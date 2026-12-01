import { redirect } from 'next/navigation';
import PelangganClient from '@/components/PelangganClient';
import { getServerSession, sanitizeUser } from '@/lib/auth';
import store from '@/lib/store';

export const dynamic = 'force-dynamic';

export const metadata = {
  title: 'Kopi Ruang — Pelanggan',
};

export default async function PelangganPage() {
  const session = await getServerSession();
  if (!session) {
    redirect('/');
  }

  store.initAllStores();
  const users = store.readUsers();
  const userRecord = users.find((u) => u.id === session.id) || session;

  return <PelangganClient initialUser={sanitizeUser(userRecord)} />;
}
