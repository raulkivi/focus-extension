import { build } from 'esbuild';
import { cpSync, rmSync } from 'node:fs';

rmSync('dist', { recursive: true, force: true });
await build({
  entryPoints: {
    content: 'src/content/index.js',
    background: 'src/background/index.js',
    popup: 'src/popup/index.js',
    options: 'src/options/index.js',
    welcome: 'src/welcome/index.js',
  },
  bundle: true,
  format: 'iife',
  target: 'chrome120',
  outdir: 'dist',
});
cpSync('static', 'dist', { recursive: true });
console.log('Built extension into dist/');
