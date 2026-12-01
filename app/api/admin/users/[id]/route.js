import { NextResponse } from 'next/server';
import store from '@/lib/store';
import {
  ALLOWED_ROLES,
  hashPassword,
  readBodySafe,
  requireAdmin,
  sanitizeUser,
} from '@/lib/auth';

export async function PUT(req, context) {
  const { session, errorResponse } = await requireAdmin();
  if (errorResponse) return errorResponse;

  const { id } = await context.params;
  const users = store.readUsers();
  const idx = users.findIndex((u) => u.id === id);
  if (idx === -1) {
    return NextResponse.json({ ok: false, message: 'Pengguna tidak ditemukan.' }, { status: 404 });
  }

  try {
    const body = await readBodySafe(req);
    const name = String(body.name || '').trim();
    const role = ALLOWED_ROLES.includes(body.role) ? body.role : users[idx].role;
    const active = typeof body.active === 'boolean' ? body.active : users[idx].active !== false;
    const password = String(body.password || '');

    if (name.length < 2) {
      return NextResponse.json(
        { ok: false, message: 'Nama lengkap minimal 2 karakter.' },
        { status: 400 }
      );
    }
    if (id === session.id && !active) {
      return NextResponse.json(
        { ok: false, message: 'Anda tidak dapat menonaktifkan akun sendiri.' },
        { status: 400 }
      );
    }

    const updated = {
      ...users[idx],
      name,
      role,
      active,
    };
    if (password) {
      if (password.length < 6) {
        return NextResponse.json(
          { ok: false, message: 'Password baru minimal 6 karakter.' },
          { status: 400 }
        );
      }
      updated.passwordHash = hashPassword(password);
    }

    users[idx] = updated;
    store.writeUsers(users);
    return NextResponse.json({ ok: true, user: sanitizeUser(updated) });
  } catch (err) {
    return NextResponse.json({ ok: false, message: err.message }, { status: 400 });
  }
}

export async function DELETE(_req, context) {
  const { session, errorResponse } = await requireAdmin();
  if (errorResponse) return errorResponse;

  const { id } = await context.params;
  const users = store.readUsers();
  const idx = users.findIndex((u) => u.id === id);
  if (idx === -1) {
    return NextResponse.json({ ok: false, message: 'Pengguna tidak ditemukan.' }, { status: 404 });
  }
  if (id === session.id) {
    return NextResponse.json(
      { ok: false, message: 'Anda tidak dapat menghapus akun yang sedang digunakan.' },
      { status: 400 }
    );
  }

  users.splice(idx, 1);
  store.writeUsers(users);
  return NextResponse.json({ ok: true });
}
