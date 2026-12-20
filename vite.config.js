import { defineConfig } from 'vite';
import { readFileSync } from 'node:fs';

const pkg = JSON.parse(readFileSync(new URL('./package.json', import.meta.url)));

// الباك ملف ES واحد فيه كل حاجة (three + اللعبة + الستايل) عشان يتخزن ويتحمّل من الجهاز بسهولة
export default defineConfig(({ command }) => ({
  define: { __PACK_VERSION__: JSON.stringify(pkg.version) },
  build:
    command === 'build'
      ? {
          outDir: 'dist/packs/snowball',
          emptyOutDir: true,
          target: 'es2020',
          minify: true,
          lib: { entry: 'src/index.js', formats: ['es'], fileName: () => 'snowball.js' },
          rollupOptions: { output: { inlineDynamicImports: true, minify: true } },
        }
      : undefined,
}));
