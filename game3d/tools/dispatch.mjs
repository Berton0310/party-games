// 派一張任務單給 AGY：node tools/dispatch.mjs 03
// 1 另開一個資料夾和分支  2 AGY 寫程式  3 這裡幫它跑檢查，沒過就把錯誤丟回去讓它修，最多 3 輪
// 4 檢查有沒有改到不該改的檔。不會自動合併
//
// AGY 在背景模式不能跑指令，一跑就被擋下來中斷，所以檢查由這裡跑。不要為了這個去開跳過所有權限的選項。
import { spawn, execFileSync, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROUNDS = 3, ARGS = (process.env.AGY_ARGS || '--model gemini-4-neon-high --mode accept-edits').split(' ').filter(Boolean);
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..'), no = process.argv[2], win = process.platform === 'win32';
const git = (a, cwd = root) => execFileSync('git', ['-c', 'core.quotepath=false', ...a], { cwd, encoding: 'utf8' }).trimEnd();
const die = m => { console.error('✗ ' + m); process.exit(1); };

// ---- 讀任務單 ----
const dir = path.join(root, 'game3d/tasks'), file = fs.readdirSync(dir).find(f => /^\d\d$/.test(no || '') && f.startsWith(no + '-') && f.endsWith('.md'));
if (!file) die('用法：node tools/dispatch.mjs 03。現有的任務單：' + fs.readdirSync(dir).filter(f => /^\d\d-/.test(f)).join('、'));
const head = /^---\r?\n([\s\S]*?)\r?\n---/.exec(fs.readFileSync(path.join(dir, file), 'utf8'))?.[1] || '';
const get = k => head.split(/\r?\n/).filter(l => l.startsWith(k + ':')).map(l => l.slice(k.length + 1).trim());
const allow = get('可以改'), checks = get('檢查'), minutes = +(get('分鐘')[0] || 30), status = get('狀態')[0];
if (status !== '可以派') die(`這張任務單的狀態是「${status}」，還不能派`);
if (!allow.length || !checks.length) die('任務單少了「可以改」或「檢查」');
if (git(['status', '--porcelain'])) die('這裡還有沒存進 git 的修改，先 commit 再派，AGY 才拿得到最新的檔案');

// ---- 開資料夾 ----
const tree = path.join(root, '..', path.basename(root) + '-agy-' + no), branch = 'agy/' + no, base = git(['rev-parse', 'HEAD']);
if (fs.existsSync(tree)) die(`上一次的資料夾還在：${tree}\n  看完不要了，再執行：git worktree remove --force "${tree}" 和 git branch -D ${branch}`);
git(['worktree', 'add', '-b', branch, tree]);
const logs = path.join(root, 'game3d/logs'), logFile = path.join(logs, `agy-${no}.log`), failFile = 'game3d/logs/check.txt';      // logs/ 不進 git，所以不會算成改到別的檔
fs.mkdirSync(logs, { recursive: true }); fs.mkdirSync(path.join(tree, 'game3d/logs'), { recursive: true }); fs.writeFileSync(logFile, '');
console.log(`派出 ${file}\n資料夾 ${tree}\n每輪最多 ${minutes} 分鐘，最多 ${ROUNDS} 輪，過程記在 game3d/logs/agy-${no}.log`);

// ---- 跑一輪 AGY ----
const RULE = 'Edit only the files the task lists under 可以改. You cannot run commands here: do not try to run tests or any shell command, they will be run for you afterwards. Do not commit, push, or delete anything.';
function agy(prompt) {
  return new Promise(done => {
    const c = spawn('agy', [...ARGS, '-p', prompt], { cwd: tree, stdio: ['ignore', 'pipe', 'pipe'], detached: !win }); let late = false, tail = '';
    const keep = d => { fs.appendFileSync(logFile, d); tail = (tail + d).slice(-4000); }; c.stdout.on('data', keep); c.stderr.on('data', keep);
    const timer = setTimeout(() => { late = true; if (win) spawnSync('taskkill', ['/pid', String(c.pid), '/T', '/F']); else try { process.kill(-c.pid, 'SIGKILL'); } catch {} }, minutes * 60000);
    const end = why => { clearTimeout(timer); done(late ? `超過 ${minutes} 分鐘，已經停掉` : /auto-denied/.test(tail) ? '想跑指令被擋下來' : why); };
    c.on('error', e => end(e.code === 'ENOENT' ? '找不到 agy 指令' : e.message)); c.on('close', code => end(code ? `沒有正常結束（${code}）` : ''));
  });
}
const changed = () => git(['status', '--porcelain', '-uall'], tree).split('\n').filter(Boolean).map(l => l.slice(3).replace(/^"|"$/g, '').split(' -> ').pop());
const check = () => checks.map(k => { const r = spawnSync(k, { cwd: tree, shell: true, encoding: 'utf8', timeout: 180000 }); return { k, ok: r.status === 0, out: (r.stdout || '') + (r.stderr || '') }; });

let results = [], stop = '';
for (let i = 1; i <= ROUNDS; i++) {
  const t0 = Date.now(), fix = i > 1;
  if (fix) fs.writeFileSync(path.join(tree, failFile), results.filter(r => !r.ok).map(r => `$ ${r.k}\n${r.out}`).join('\n\n').slice(-20000));
  stop = await agy(fix ? `The checks for game3d/tasks/${file} failed. Read ${failFile} for the output, reread the task and its test file, then fix your code. ${RULE}` : `Read AGENTS.md and game3d/tasks/${file} in this folder, then finish that task completely. ${RULE}`);
  results = check(); const bad = results.filter(r => !r.ok);
  console.log(`第 ${i} 輪 ${Math.round((Date.now() - t0) / 1000)} 秒：${stop ? 'AGY ' + stop + '；' : ''}${bad.length ? '檢查沒過' : '檢查都過了'}`);
  if (!bad.length || (!changed().length && stop)) break;
}

// ---- 結果 ----
const files = changed(), moved = git(['rev-parse', 'HEAD'], tree) !== base, bad = files.filter(f => !allow.some(a => (a.endsWith('/') ? f.startsWith(a) : f === a))), all = [];
const say = (ok, m) => { all.push(ok); console.log((ok ? '✓ ' : '✗ ') + m); };
if (!files.length && !moved) { git(['worktree', 'remove', '--force', tree]); git(['branch', '-D', branch]); die(`一個檔案都沒改${stop ? '，AGY ' + stop : ''}。空的資料夾已經收掉，可以直接重派`); }
say(true, '改了：' + files.join('、')); say(!bad.length, bad.length ? '改到不該改的：' + bad.join('、') : '沒有改到別的檔案'); if (moved) say(false, 'AGY 自己 commit 了，檢查時要連 commit 一起看');
for (const r of results) { say(r.ok, '檢查 ' + r.k); if (!r.ok) console.log(r.out.split('\n').slice(-25).join('\n')); }
const pass = all.every(Boolean);
console.log(pass ? `\n通過。接著由負責人看過內容，再合併：\n  cd "${tree}"，commit 後回到原本的資料夾執行 git merge ${branch}` : '\n沒通過，先不要合併'); process.exit(pass ? 0 : 1);
