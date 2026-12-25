// GitHub sekin bo'lsa — tarqatish uchun ikkita zip (admin kompyuterida):
//   node admin/zip-yasa.mjs [chiqish papkasi] [--faqat-repo]   (sukut: ../tarqatish; --faqat-repo — modellar zip'i qayta yasalmaydi)
//   1. video-tayyorlash-uchun.zip (~25 MB) — GitHub'dagi reponing o'zi (git clone --depth 1, .git bilan — keyin `yangila`
//      ishlaydi). Faqat ochiq fayllar + shifrlangan paket: token baribir kerak. MAHALLIY papkadan EMAS (unda fayllar ochiq).
//   2. modellar.zip (~1,6 GB) — ochiq modellar: whisper (kesh/modellar/navaistt_v2_medium_ct2) va Gapiring (real-video/kesh/gapiring/edge).
// Zip — Windows'ning o'z tar.exe si bilan (2 GB dan katta faylda ham ishlaydi).
import fs from 'fs';
import os from 'os';
import path from 'path';
import { spawnSync } from 'child_process';
import { ILDIZ, REPO } from '../ochar.mjs';

const ARG = process.argv.slice(2), FAQAT_REPO = ARG.includes('--faqat-repo');
const CHIQ = path.resolve(ARG.find((a) => !a.startsWith('--')) || path.join(ILDIZ, '..', 'tarqatish'));
fs.mkdirSync(CHIQ, { recursive: true });
const ishla = (b, a, o = {}) => { const r = spawnSync(b, a, { stdio: 'inherit', ...o }); if (r.status) throw new Error(`${b} ${a[0]} yiqildi`); };
// Git Bash'dagi GNU tar «D:» ni tarmoq manzili deb tushunadi va zip yasamaydi — Windows'ning o'z bsdtar'i
const TAR = path.join(process.env.SystemRoot || 'C:\\Windows', 'System32', 'tar.exe');
const mb = (f) => (fs.statSync(f).size / 1048576).toFixed(1) + ' MB';

// 1. repo
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'zip-'));
ishla('git', ['clone', '-q', '--depth', '1', `https://github.com/${REPO}.git`, path.join(tmp, 'video-tayyorlash-uchun')]);
const z1 = path.join(CHIQ, 'video-tayyorlash-uchun.zip'); fs.rmSync(z1, { force: true });
ishla(TAR, ['-a', '-c', '-f', z1, 'video-tayyorlash-uchun'], { cwd: tmp });
fs.rmSync(tmp, { recursive: true, force: true });
console.log(`1. ${z1} — ${mb(z1)}`);

// 2. modellar (o'zgarmaydi — yangi versiyadan keyin faqat repo zip'i yangilanadi)
if (FAQAT_REPO) process.exit(0);
const W = path.join(ILDIZ, 'kesh', 'modellar', 'navaistt_v2_medium_ct2'), G = path.join(ILDIZ, 'real-video', 'kesh', 'gapiring', 'edge');
for (const p of [W, G]) if (!fs.existsSync(p)) throw new Error('topilmadi: ' + p);
const m = fs.mkdtempSync(path.join(os.tmpdir(), 'zipm-'));
fs.writeFileSync(path.join(m, 'OQI.txt'), [
  'Video tayyorlash — modellar (ochiq, sir yo\'q).',
  'Claude\'ga ayting: «modellar zip\'da, papkasi: <ochilgan joy>».',
  '  navaistt_v2_medium_ct2  -> ornat.ps1 -ModelManba "<ochilgan joy>\\navaistt_v2_medium_ct2"',
  '  gapiring\\edge           -> <papka>\\real-video\\kesh\\gapiring\\edge ga ko\'chiriladi', ''].join('\r\n'));
const z2 = path.join(CHIQ, 'modellar.zip'); fs.rmSync(z2, { force: true });
ishla(TAR, ['-a', '-c', '-f', z2, '-C', m, 'OQI.txt', '-C', path.dirname(W), path.basename(W), '-C', path.dirname(path.dirname(G)), 'gapiring/edge']);
fs.rmSync(m, { recursive: true, force: true });
console.log(`2. ${z2} — ${mb(z2)}`);
