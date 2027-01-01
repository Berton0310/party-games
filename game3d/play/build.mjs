// 把電視和手機的程式各包成一個檔。
// import x from 'all:panels' 會拿到整個資料夾：{ 檔名: export default }，所以加新面板、新遊戲不用改清單
import { build } from 'esbuild';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const DIR = fileURLToPath(new URL('.', import.meta.url));
const SETS = {
  panels: () => fs.readdirSync(DIR + 'phone/panels').filter(f => f.endsWith('.js')).map(f => [f.slice(0, -3), './phone/panels/' + f]),
  games: () => fs.readdirSync(DIR + 'games').filter(f => fs.existsSync(path.join(DIR, 'games', f, 'tv.js'))).map(f => [f, `./games/${f}/tv.js`])
};
const all = { name: 'all', setup(b) {
  b.onResolve({ filter: /^all:/ }, a => ({ path: a.path.slice(4), namespace: 'all' }));
  b.onLoad({ filter: /.*/, namespace: 'all' }, a => { const L = SETS[a.path](); return { resolveDir: DIR, contents: L.map(([, f], i) => `import m${i} from ${JSON.stringify(f)};`).join('\n') + `\nexport default { ${L.map(([n], i) => `${JSON.stringify(n)}: m${i}`).join(', ')} };` }; });
} };
await build({ entryPoints: { screen: DIR + 'tv/screen.js', phone: DIR + 'phone/main.js' }, outdir: DIR + 'dist', bundle: true, minify: true, format: 'iife', target: 'es2020', plugins: [all], loader: { '.glb': 'binary', '.webp': 'dataurl' }, legalComments: 'none' });
