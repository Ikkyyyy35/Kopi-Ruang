import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import AdminClient from '@/components/AdminClient';
import { getServerSession, roleHomePath } from '@/lib/auth';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Kopi Ruang — Admin Panel',
};

export default async function AdminPage() {
  const session = await getServerSession();
  if (!session) {
    redirect('/');
  }
  if (session.role !== 'Admin') {
    redirect(roleHomePath(session.role));
  }

  return (
    <AdminClient
      initialUser={{
        id: session.id,
        name: session.name,
        username: session.username,
        role: session.role,
      }}
    />
  );
}
