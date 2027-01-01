import { build } from 'esbuild'; import { fileURLToPath } from 'node:url';
const d = fileURLToPath(new URL('.', import.meta.url)); await build({ entryPoints: [d + 'screen.js'], outfile: d + 'dist/screen.js', bundle: true, minify: true, format: 'iife', loader: { '.glb': 'binary', '.webp': 'dataurl' }, legalComments: 'none' });
