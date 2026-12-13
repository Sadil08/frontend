import { ldString } from '@/content/seo';

/** One JSON-LD block. Server component; no client JS. */
export default function JsonLd({ data }: { data: unknown }) {
  return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: ldString(data) }} />;
}
