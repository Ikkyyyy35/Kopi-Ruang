import { redirect } from 'next/navigation';
import { getServerSession, roleHomePath } from '@/lib/auth';

export const dynamic = 'force-dynamic';

export default async function DashboardPage() {
  const session = await getServerSession();
  if (!session) {
    redirect('/');
  }
  redirect(roleHomePath(session.role));
}
