import { DEFAULT_BRAND } from '@/config/brandDefaults';
import { llmsText } from '@/content/llms';

export const dynamic = 'force-static';

export function GET(): Response {
  return new Response(llmsText(DEFAULT_BRAND), {
    headers: { 'content-type': 'text/plain; charset=utf-8', 'cache-control': 'public, max-age=3600' },
  });
}
