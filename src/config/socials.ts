/** Official profiles, listed only on the domain they belong to. */
export interface SocialProfile {
  label: string;
  url: string;
}

const EDIWELL_SOCIALS: SocialProfile[] = [
  { label: 'YouTube', url: 'https://www.youtube.com/@ediwellapp' },
  { label: 'TikTok', url: 'https://www.tiktok.com/@ediwellapp' },
  { label: 'Instagram', url: 'https://www.instagram.com/ediwellapp/' },
  { label: 'Facebook', url: 'https://www.facebook.com/profile.php?id=61598040602083' },
];

const SOCIALS_BY_DOMAIN: Record<string, SocialProfile[]> = { 'ediwell.app': EDIWELL_SOCIALS };

export const socialProfiles = (domain: string): SocialProfile[] => SOCIALS_BY_DOMAIN[domain] ?? [];
