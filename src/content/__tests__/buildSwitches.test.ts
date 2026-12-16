import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

/** FLOW-2: NEXT_PUBLIC_* values are frozen into the bundle at build time, so the image build has to be given them. */
function sources(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    if (name === '__tests__') return [];
    if (statSync(path).isDirectory()) return sources(path);
    return /\.tsx?$/.test(name) ? [path] : [];
  });
}

const used = [...new Set(sources('src').flatMap((p) => readFileSync(p, 'utf8').match(/process\.env\.NEXT_PUBLIC_[A-Z_]+/g) ?? []))]
  .map((m) => m.replace('process.env.', ''))
  .filter((name) => name !== 'NEXT_PUBLIC_API_URL'); // deliberately empty: same domain everywhere

const dockerfile = readFileSync('Dockerfile', 'utf8');
const ci = readFileSync('.github/workflows/ci.yml', 'utf8');

describe('build-time switches', () => {
  it('finds the switches the app reads', () => {
    expect(used).toEqual(expect.arrayContaining(['NEXT_PUBLIC_AI_VIDEO', 'NEXT_PUBLIC_NOTE_CHAT', 'NEXT_PUBLIC_LANGUAGES']));
  });

  it.each(used)('%s reaches the image build, off unless asked for', (name) => {
    expect(dockerfile).toContain(`ARG ${name}=""`);
    expect(dockerfile).toContain(`${name}=$${name}`);
    expect(dockerfile.indexOf(`${name}=$${name}`)).toBeLessThan(dockerfile.indexOf('npm run build'));
    expect(ci).toContain(`--build-arg ${name}="\${{ vars.${name} }}"`);
  });
});
