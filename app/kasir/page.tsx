import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import KasirClient from '@/components/KasirClient';
import { getServerSession } from '@/lib/auth';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Kopi Ruang — Kasir',
};

export default async function KasirPage() {
  const session = await getServerSession();
  if (!session) {
    redirect('/');
  }
  if (session.role !== 'Kasir' && session.role !== 'Admin') {
    redirect('/pelanggan');
  }

  return (
    <KasirClient
      initialUser={{
        id: session.id,
        name: session.name,
        username: session.username,
        role: session.role,
      }}
    />
  );
}
