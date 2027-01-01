// 看全部角色：npm run look　　重拍大頭照：npm run look -- faces　　包成一個檔給別人看：npm run look -- html 檔名.html
import { build } from 'esbuild';
import { spawn } from 'node:child_process';
import fs from 'node:fs'; import http from 'node:http'; import os from 'node:os'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
import { CAST } from '../play/core/scenes.mjs';
const DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), PEOPLE = path.join(DIR, 'assets/people'), [what, out] = process.argv.slice(2);
const js = (await build({ entryPoints: [path.join(DIR, 'tools/look.js')], bundle: true, minify: true, format: 'iife', write: false, loader: { '.glb': 'binary', '.webp': 'dataurl' }, legalComments: 'none' })).outputFiles[0].text.replace(/<\/script/g, '<\\/script');
const list = Object.entries(CAST).filter(([n]) => fs.existsSync(path.join(PEOPLE, n + '.glb'))), page = glb => `<!doctype html><html lang="zh-Hant"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>全部角色</title><body><script>window.LOOK={list:${JSON.stringify(list)},glb:${glb}}</script><script>${js}</script></body></html>`;
if (what === 'html') { const data = Object.fromEntries(list.map(([n]) => [n, 'data:model/gltf-binary;base64,' + fs.readFileSync(path.join(PEOPLE, n + '.glb')).toString('base64')])); fs.writeFileSync(out || 'look.html', page(`n=>(${JSON.stringify(data)})[n]`)); process.exit(0); }
const html = page('n=>"/"+n+".glb"'), server = http.createServer((q, s) => { const n = /^\/([a-z]+)\.glb$/.exec(q.url)?.[1]; if (n && Object.hasOwn(CAST, n) && fs.existsSync(path.join(PEOPLE, n + '.glb'))) s.end(fs.readFileSync(path.join(PEOPLE, n + '.glb'))); else { s.setHeader('content-type', 'text/html; charset=utf-8'); s.end(html); } });
server.listen(+process.env.PORT || 0, '127.0.0.1', () => {
  const url = `http://127.0.0.1:${server.address().port}/`;
  if (what !== 'faces') { console.log(url); if (!process.env.PORT) spawn(process.platform === 'win32' ? 'explorer' : 'open', [url], { detached: true }); return; }
  const chrome = process.env.CHROME || ['C:/Program Files/Google/Chrome/Application/chrome.exe', 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', '/usr/bin/google-chrome'].find(f => fs.existsSync(f)), tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'look-')), c = spawn(chrome, ['--headless=new', '--user-data-dir=' + tmp, '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--virtual-time-budget=60000', '--dump-dom', url + '?faces'], { stdio: ['ignore', 'pipe', 'ignore'] }); let dom = ''; c.stdout.on('data', d => { dom += d; });
  c.on('close', () => { const m = /<pre[^>]*id="faces"[^>]*>([\s\S]*?)<\/pre>/.exec(dom); if (!m) { console.error('沒拍成功', dom.slice(-400)); process.exit(1); } for (const [n, u] of Object.entries(JSON.parse(m[1]))) fs.writeFileSync(path.join(DIR, 'play/faces', n + '.webp'), Buffer.from(u.split(',')[1], 'base64')); console.log('拍好', list.length, '張'); fs.rmSync(tmp, { recursive: true, force: true }); process.exit(0); });
});
