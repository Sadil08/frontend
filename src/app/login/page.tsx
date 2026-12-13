import type { Metadata } from 'next';
import { DEFAULT_BRAND } from '@/config/brandDefaults';
import { pageMetadata } from '@/content/seo';
import AuthLayoutV2 from '@/components/v2/auth/AuthLayoutV2';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = pageMetadata(DEFAULT_BRAND, {
  path: '/login',
  title: `Sign in | ${DEFAULT_BRAND.name}`,
  description: `Sign in to ${DEFAULT_BRAND.name} to mark your maths past papers.`,
  index: false,
});

export default function LoginPage() {
  return <AuthLayoutV2 isRegister={false} />;
}
