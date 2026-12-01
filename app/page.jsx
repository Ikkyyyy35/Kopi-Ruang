import { redirect } from 'next/navigation';
import AuthClient from '@/components/AuthClient';
import { getServerSession, roleHomePath } from '@/lib/auth';

export const dynamic = 'force-dynamic';

export default async function HomePage() {
  const session = await getServerSession();
  if (session) {
    redirect(roleHomePath(session.role));
  }
  return <AuthClient />;
}
