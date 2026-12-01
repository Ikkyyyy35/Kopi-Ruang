import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import PelangganClient from '@/components/PelangganClient';
import { getServerSession, sanitizeUser } from '@/lib/auth';
import { initAllStores, readUsers } from '@/lib/store';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Kopi Ruang — Pelanggan',
};

export default async function PelangganPage() {
  const session = await getServerSession();
  if (!session) {
    redirect('/');
  }

  initAllStores();
  const users = readUsers();
  const userRecord = users.find((u) => u.id === session.id) || session;

  return <PelangganClient initialUser={sanitizeUser(userRecord)} />;
}
