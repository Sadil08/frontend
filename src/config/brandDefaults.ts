/**
 * Brand defaults, split out of brand.ts (which is a client module) so server components (metadata, JSON-LD,
 * sitemap) can read them. brand.ts re-exports everything here, so it stays the one place the app imports from.
 */
export interface Brand {
  name: string;
  tagline: string;
  supportEmail: string;
  domain: string;
}

export const DEFAULT_BRAND: Brand = {
  name: 'Ediwell',
  tagline: 'Get your exam papers marked, and learn from every mistake.',
  supportEmail: 'support@edifylabs.app',
  domain: 'edifylabs.app',
};

/**
 * The company that sells the service, shown on the contact page, footers and legal pages (payment providers
 * require it). The name and number are from the certificate of incorporation. A line left empty is not shown.
 */
export const BUSINESS = {
  legalName: 'BlackSeed Venture Lab (Pvt) Ltd',
  companyNumber: 'PV 00358447',
  country: 'Sri Lanka',
  phone: '+94 70 717 0688',
  postalAddress: '244/2 Udayakumara Wijethunga Mawatha, Korathota, Kaduwela, Sri Lanka',
};

export const companyLine = `${BUSINESS.legalName}, company number ${BUSINESS.companyNumber}, ${BUSINESS.country}`;

/** Shown in the public footers while people may still know the old name. */
export const FORMER_NAME = 'Edify';
