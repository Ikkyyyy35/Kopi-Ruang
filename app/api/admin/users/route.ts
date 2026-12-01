import crypto from 'crypto';
import { NextRequest, NextResponse } from 'next/server';
import { readUsers, writeUsers } from '@/lib/store';
import {
  hashPassword,
  isAllowedRole,
  readBodySafe,
  requireAdmin,
  sanitizeUser,
} from '@/lib/auth';
import { errorMessage } from '@/lib/format';
import type { UserRecord, UserRole } from '@/lib/types';

export async function GET() {
  const { errorResponse } = await requireAdmin();
  if (errorResponse) return errorResponse;
  return NextResponse.json({ ok: true, users: readUsers().map(sanitizeUser) });
}

export async function POST(req: NextRequest) {
  const { errorResponse } = await requireAdmin();
  if (errorResponse) return errorResponse;

  try {
    const body = await readBodySafe(req);
    const name = String(body.name || '').trim();
    const username = String(body.username || '').trim().toLowerCase();
    const role: UserRole = isAllowedRole(body.role) ? body.role : 'Pelanggan';
    const active = body.active !== false;
    const password = String(body.password || '');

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

    const users = readUsers();
    if (users.some((u) => u.username.toLowerCase() === username)) {
      return NextResponse.json(
        { ok: false, message: 'Username sudah digunakan.' },
        { status: 409 }
      );
    }

    const newUser: UserRecord = {
      id: `usr_${crypto.randomBytes(6).toString('hex')}`,
      name,
      username,
      role,
      active,
      passwordHash: hashPassword(password),
      createdAt: new Date().toISOString(),
    };
    users.push(newUser);
    writeUsers(users);
    return NextResponse.json({ ok: true, user: sanitizeUser(newUser) }, { status: 201 });
  } catch (err) {
    return NextResponse.json(
      { ok: false, message: errorMessage(err, 'Gagal menambahkan pengguna.') },
      { status: 400 }
    );
  }
}
