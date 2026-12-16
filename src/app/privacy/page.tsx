import type { Metadata } from 'next';
import { DEFAULT_BRAND } from '@/config/brandDefaults';
import { PRIVACY_PROMISE } from '@/content/marketing';
import { breadcrumbLd, pageMetadata } from '@/content/seo';
import JsonLd from '@/components/v2/JsonLd';
import ProsePage from '@/components/v2/ProsePage';
import { Callout } from '@/ui/v2/Callout';

const brand = DEFAULT_BRAND;

export const metadata: Metadata = pageMetadata(brand, {
  path: '/privacy',
  title: `Privacy promise: your papers stay yours | ${brand.name}`,
  description: `How ${brand.name} treats your papers, answers and photos in plain English: no ads, no selling data, photos deleted after 90 days.`,
});

/** Plain-English privacy summary from positioning.md. A reviewed legal text is a NEEDS_USER item; this page says so. */
export default function PrivacyPage() {
  return (
    <ProsePage
      before={<JsonLd data={breadcrumbLd(brand, [{ name: brand.name, path: '/' }, { name: 'Privacy', path: '/privacy' }])} />}
      title="Privacy promise"
      intro={PRIVACY_PROMISE}
      sections={[
        { heading: 'What we keep, and for how long', body: ['Images (photos and scans of your papers and answers) are deleted after 90 days. Pictures you save inside a note are kept until you remove the picture or delete the note. Marks and feedback text stay in your account so you can keep your notebook. If you report an AI reply to us, the text you report is kept for 90 days.', 'You can delete a paper and its data at any time, and its files go with it.'] },
        { heading: 'Who can see your work', body: ['Only the signed-in account sees its own papers and answers. Our staff do not browse student work. Access for support is limited and logged.'] },
        { heading: 'What we do not do', body: ['We do not sell your data and we do not show ads.'] },
        { heading: 'Signing in', body: ['You can sign in with Google or with an email address and password. With Google sign-in we receive the name and email address Google shares for that purpose.'] },
        { heading: 'Contact', body: [`Questions or requests about your data: ${brand.supportEmail}.`] },
      ]}
    >
      <div className="mt-8 max-w-prose">
        <Callout tone="info" title="A plain-English summary">
          This page explains our practice in plain English. A fuller legal text, reviewed by a lawyer, will replace it before payments go live.
        </Callout>
      </div>
    </ProsePage>
  );
}
