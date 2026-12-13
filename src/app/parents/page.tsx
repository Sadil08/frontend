import type { Metadata } from 'next';
import { DEFAULT_BRAND } from '@/config/brandDefaults';
import { audiencePage } from '@/content/marketing';
import { pageMetadata } from '@/content/seo';
import AudienceView from '@/components/v2/AudienceView';

const page = audiencePage('parents', DEFAULT_BRAND);

export const metadata: Metadata = pageMetadata(DEFAULT_BRAND, { path: '/parents', title: page.title, description: page.description });

export default function ParentsPage() {
  return <AudienceView slug="parents" />;
}
