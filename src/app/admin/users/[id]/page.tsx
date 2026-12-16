'use client';

import { useParams } from 'next/navigation';
import { UserDetailScreen } from '@/ui/admin/userDetail';

export default function Page() {
  return <UserDetailScreen userId={Number(useParams()?.id)} />;
}
