// 把程式、模型、貼圖全部包成一個 HTML，點兩下就能開
import { build } from 'esbuild'; import fs from 'fs';
const entry = process.argv[2] || 'src/main.js', out = process.argv[3] || '畫質樣品.html';
const r = await build({ entryPoints: [entry], bundle: true, minify: true, format: 'iife', write: false, loader: { '.glb': 'binary', '.webp': 'dataurl' }, legalComments: 'none' });
const js = r.outputFiles[0].text.replace(/<\/script/g, '<\\/script');
fs.writeFileSync(out, fs.readFileSync('src/index.html', 'utf8').replace('/*JS*/', () => js));
console.log(out, (fs.statSync(out).size / 1e6).toFixed(1) + ' MB');
