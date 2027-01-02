import type { Metadata } from 'next';
import { DEFAULT_BRAND, companyLine } from '@/config/brandDefaults';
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
        { heading: 'Who is responsible', body: [`${companyLine}. Last updated 2 January 2027.`] },
        { heading: 'What we collect', body: ['Your name, email address, country, birth month and year, and part of your network address when you sign up and sign in. The papers, answers, photos, handwriting and notes you add, and the marks and feedback produced from them. What you bought and when. If a parent’s agreement is needed, their email address until they answer.'] },
        { heading: 'Why we use it', body: ['To run your account, mark your work and show you the results, take payments, answer you, and stop abuse of the service.'] },
        { heading: 'What is sent to the AI', body: ['To mark your work, make a video or answer a question about a notepad, we send Google’s AI the parts it needs: the question paper pages, the photos or scans of your answers, and the text and handwriting on the notepad page you ask about (typed notes, handwriting drawn on a page, and pictures you added). Nothing is sent until you press the button for that action, and typing or writing in a notepad on its own sends nothing. We do not use your work to train our own models, and the AI service we use does not use it to train Google’s models. AI replies can be wrong.'] },
        { heading: 'When a parent pays', body: ['A student can make a link for a parent. Whoever opens it sees the student\u2019s username and the pack. The parent\u2019s email address is sent to PayHere for the receipt; we do not keep it.'] },
        { heading: 'Trying a question without an account', body: ['If you try the sample question, what you type is sent to Google’s AI to be marked. We do not save it, and we do not ask who you are. We keep a daily count of tries and their cost, and part of your network address for up to a day to limit how many tries it gets.'] },
        { heading: 'Who handles it for us', body: ['The AI that reads and marks your work is provided by Google, so the pages and text needed for that are sent to it. Payments are handled by PayHere; we do not receive your card number. Our hosting, file storage and email providers process data for us. To tell people from robots, our sign-in, sign-up, password, feedback and try-a-question forms use Cloudflare’s Turnstile check, which looks at how your browser behaves and receives your network address. Some of these are outside your country.'] },
        { heading: 'Questions and answers', body: ['What you post there (your nickname, text, photos and handwriting) is public: anyone can read it and search engines may list it. Your email address and real name are not shown. Posts and their pictures stay until you delete them or your account is closed. We check posted text automatically, without AI, and our staff look at reported posts. If you turn it on, we email you when your question is answered.'] },
        { heading: 'Cookies', body: ['We use a cookie to keep you signed in, and your browser stores your settings, such as the night theme. There is no advertising tracking. If you say yes when we ask, we also use Google Analytics on the live site to count visits: it sets cookies and sends Google the pages you open and an approximate location, never your papers, answers or notes. If you say no, nothing from Google Analytics loads. You can change your answer at any time with “Visit statistics” at the bottom of the page.'] },
        { heading: 'Your choices', body: ['You can see and delete your papers and notes in the service. To see, correct or remove the personal details we hold about you, or to close your account, email us. Records of payments are kept as long as the law requires. A parent or guardian can ask for the same about their child.'] },
        { heading: 'What we keep, and for how long', body: ['Images (photos and scans of your papers and answers) are deleted after 90 days. Pictures you save inside a note are kept until you remove the picture or delete the note. Marks and feedback text stay in your account so you can keep your notebook. If you report an AI reply to us, the text you report is kept for 90 days.', 'You can delete a paper and its data at any time, and its files go with it.'] },
        { heading: 'Who can see your work', body: ['Your own papers, answers and notes are seen only by your account. Work you do for a school class is seen by that school’s teachers. Our staff do not browse student work. Access for support is limited and logged.'] },
        { heading: 'What we do not do', body: ['We do not sell your data and we do not show ads.'] },
        { heading: 'Keeping it safe', body: ['We take reasonable care to protect your data, but no system that runs over the internet is perfectly secure.'] },
        { heading: 'When we may disclose it', body: ['Besides the providers named above, we share your personal details only if you agree or the law requires it.'] },
        { heading: 'Changes to this page', body: ['We may update this page, and the date at the top shows when we last did.'] },
        { heading: 'Signing in', body: ['You can sign in with Google or with an email address and password. With Google sign-in we receive the name and email address Google shares for that purpose.'] },
        { heading: 'Contact', body: [`Questions or requests about your data: ${brand.supportEmail}.`] },
      ]}
    >
      <div className="mt-8 max-w-prose">
        <Callout tone="info" title="A plain-English summary">
          This page explains our practice in plain English.
        </Callout>
      </div>
    </ProsePage>
  );
}
