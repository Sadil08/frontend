import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  resolve: { alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) } },
  // tsconfig keeps jsx "preserve" for Next; tests need real JSX
  esbuild: { jsx: 'automatic' },
  // default is node; component tests opt in with a `// @vitest-environment jsdom` docblock
  test: { environment: 'node', include: ['src/**/*.test.{ts,tsx}'] },
});
