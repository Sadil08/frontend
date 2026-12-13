import type { Metadata } from 'next';
import { DEFAULT_BRAND } from '@/config/brandDefaults';
import { audiencePage } from '@/content/marketing';
import { pageMetadata } from '@/content/seo';
import AudienceView from '@/components/v2/AudienceView';

const page = audiencePage('students', DEFAULT_BRAND);

export const metadata: Metadata = pageMetadata(DEFAULT_BRAND, { path: '/students', title: page.title, description: page.description });

export default function StudentsPage() {
  return <AudienceView slug="students" />;
}
