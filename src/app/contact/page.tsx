import type { Metadata } from 'next';
import { BUSINESS, DEFAULT_BRAND, companyLine } from '@/config/brandDefaults';
import { breadcrumbLd, pageMetadata } from '@/content/seo';
import JsonLd from '@/components/v2/JsonLd';
import ProsePage from '@/components/v2/ProsePage';

const brand = DEFAULT_BRAND;

export const metadata: Metadata = pageMetadata(brand, {
  path: '/contact',
  title: `Contact us | ${brand.name}`,
  description: `How to reach the team and the company behind ${brand.name}, for support or a request about your data.`,
});

export default function ContactPage() {
  return (
    <ProsePage
      before={<JsonLd data={breadcrumbLd(brand, [{ name: brand.name, path: '/' }, { name: 'Contact', path: '/contact' }])} />}
      title="Contact us"
      intro={`${brand.name} is a product of ${BUSINESS.legalName}.`}
      sections={[
        { heading: 'Company', body: [BUSINESS.legalName, `Company number ${BUSINESS.companyNumber}, registered in ${BUSINESS.country}`, ...(BUSINESS.postalAddress ? [BUSINESS.postalAddress] : [])] },
        { heading: 'Email and phone', body: [<a key="mail" className="v2-focus inline-flex min-h-[44px] items-center text-accent underline" href={`mailto:${brand.supportEmail}`}>{brand.supportEmail}</a>, ...(BUSINESS.phone ? [BUSINESS.phone] : [])] },
        { heading: 'Help with a payment', body: ['Send the date and the order number from the address on your account. We reply within 3 business days.'] },
      ]}
    />
  );
}
