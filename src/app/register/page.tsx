import type { Metadata } from 'next';
import { DEFAULT_BRAND } from '@/config/brandDefaults';
import { pageMetadata } from '@/content/seo';
import AuthLayoutV2 from '@/components/v2/auth/AuthLayoutV2';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = pageMetadata(DEFAULT_BRAND, {
  path: '/register',
  title: `Create your account | ${DEFAULT_BRAND.name}`,
  description: `Create your ${DEFAULT_BRAND.name} account. Sign in with Google and your first maths paper is free, no card needed.`,
  index: false,
});

export default function RegisterPage() {
  return <AuthLayoutV2 isRegister />;
}
