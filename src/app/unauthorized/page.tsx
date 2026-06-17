"use client";

import Link from 'next/link';
import { Button, Result } from 'antd';
import { useAuth } from '@/context/AuthContext';
import { roleHome } from '@/utils/roles';

export default function UnauthorizedPage() {
  const { user } = useAuth();
  return (
    <div className="min-h-[70vh] flex items-center justify-center">
      <Result
        status="403"
        title="403"
        subTitle="You don't have permission to access this page."
        extra={
          <Link href={roleHome(user?.role)}>
            <Button type="primary">Go to your dashboard</Button>
          </Link>
        }
      />
    </div>
  );
}
