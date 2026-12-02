export function formatRupiah(amount: number | string | null | undefined): string {
  return 'Rp' + Number(amount || 0).toLocaleString('id-ID');
}

export function formatDateTime(dateStr?: string | null, timeStr?: string | null): string {
  if (!dateStr) return timeStr || '-';
  const parts = String(dateStr).split('-');
  if (parts.length !== 3) return `${dateStr} ${timeStr || ''}`.trim();
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
  const mIdx = Math.max(0, Math.min(11, Number(parts[1]) - 1));
  return `${Number(parts[2])} ${months[mIdx]} ${parts[0]}, ${timeStr || ''}`.trim();
}

export function formatFullDate(isoStr?: string | null): string {
  if (!isoStr) return '-';
  const date = new Date(isoStr);
  if (Number.isNaN(date.getTime())) return '-';
  return new Intl.DateTimeFormat('id-ID', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  }).format(date);
}

export function formatTodayLabel(): string {
  return new Intl.DateTimeFormat('id-ID', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  }).format(new Date());
}

export function getLocalTodayIso(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function getFirstName(fullName?: string | null, fallback = 'Pengguna'): string {
  return String(fullName || fallback).trim().split(/\s+/)[0] || fallback;
}

export function getInitials(fullName?: string | null, fallback = 'KR'): string {
  const words = String(fullName || fallback).trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return fallback;
  if (words.length === 1) return words[0].slice(0, 2).toUpperCase();
  return (words[0][0] + words[1][0]).toUpperCase();
}

export async function apiFetch<T = Record<string, unknown>>(
  url: string,
  options: RequestInit = {}
): Promise<T> {
  const res = await fetch(url, {
    headers: { 'Content-Type': 'application/json', ...(options.headers || {}) },
    ...options,
  });
  const data = (await res.json().catch(() => ({}))) as { ok?: boolean; message?: string } & T;
  if (res.status === 401 || res.status === 403) {
    window.location.href = '/';
    throw new Error(data.message || 'Sesi berakhir');
  }
  if (!res.ok || !data.ok) {
    throw new Error(data.message || 'Permintaan gagal');
  }
  return data;
}

export function errorMessage(err: unknown, fallback: string): string {
  return err instanceof Error && err.message ? err.message : fallback;
}

export function normalizeEmail(value: unknown): string {
  return String(value ?? '').trim().toLowerCase();
}

export function isValidEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}
