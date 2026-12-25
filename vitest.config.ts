import { defineConfig } from 'vitest/config';

export default defineConfig({ test: { include: ['{shared,scripts,server,web}/{test,src}/**/*.test.{ts,tsx}'] } });
