// Video tayyorlash vositalarini ochish (faollashtirish), tekshirish va yangilash. Faqat node, tashqi paketsiz.
//   node ochar.mjs kod                 — shu kompyuterning kodi (admin panelga yoziladi)
//   node ochar.mjs faollashtir <token>  — tokenni tekshiradi, yuk/paket.bin ni ochadi, fayllarni joylaydi
//   node ochar.mjs tekshir             — ruxsat bormi (admin cheklagan bo'lsa — fayllarni olib tashlaydi)
//   node ochar.mjs yangila             — git pull + yangi paketni ochish (+ npm ci, skill)
//   node ochar.mjs skill               — Claude skill'ini va umumiy CLAUDE.md dagi yo'llanmani o'rnatadi
//   node ochar.mjs holat               — faolmi, versiya, oxirgi tekshiruv
// Boshqa skriptlar: import { tekshir } from '<ildiz>/ochar.mjs'; await tekshir();
import fs from 'fs';
import os from 'os';
import path from 'path';
import zlib from 'zlib';
import crypto from 'crypto';
import { spawnSync } from 'child_process';
import { pathToFileURL } from 'url';

export const REPO = 'alicoder1512/video-tayyorlash-uchun';
export const ILDIZ = import.meta.dirname;
const FAOL = path.join(ILDIZ, '.faol');
const ADMIN_KALIT = path.join(ILDIZ, 'admin', '.sir', 'kalit.json');
const PAKET = path.join(ILDIZ, 'yuk', 'paket.bin');
const RUXSAT_URL = `https://raw.githubusercontent.com/${REPO}/main/ruxsat.json`;
const RUXSAT_API = `https://api.github.com/repos/${REPO}/contents/ruxsat.json?ref=main`;
const TEKSHIR_ORALIQ = 3600e3;          // shuncha vaqt ichida qayta so'ralmaydi (cheklash ko'pi bilan 1 soatda yetadi)
const OFLAYN_MUDDAT = 7 * 24 * 3600e3;  // internet bo'lmasa shuncha kun ishlayveradi
const SKILL_NOMI = 'reklama-video';
const BLOK_BOSHI = '<!-- video-tayyorlash:boshi -->', BLOK_OXIRI = '<!-- video-tayyorlash:oxiri -->';

const oqiJson = (f, sukut = null) => { try { return JSON.parse(fs.readFileSync(f, 'utf8')); } catch { return sukut; } };
const yozJson = (f, d) => { fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, JSON.stringify(d, null, 2)); };
export const adminmi = () => fs.existsSync(ADMIN_KALIT);

// ---------- kompyuter kodi ----------
const ALIFBO = '0123456789ABCDEFGHJKMNPQRSTVWXYZ'; // Crockford base32 (I, L, O, U yo'q)
function base32(buf) {
  let bit = 0, qiymat = 0, s = '';
  for (const b of buf) { qiymat = (qiymat << 8) | b; bit += 8; while (bit >= 5) { s += ALIFBO[(qiymat >>> (bit - 5)) & 31]; bit -= 5; } }
  return s;
}
function mashinaGuid() {
  if (process.platform === 'win32') {
    const r = spawnSync('reg', ['query', 'HKLM\\SOFTWARE\\Microsoft\\Cryptography', '/v', 'MachineGuid'], { encoding: 'utf8', windowsHide: true });
    const m = /MachineGuid\s+REG_SZ\s+(\S+)/i.exec(r.stdout || '');
    if (m) return m[1].toLowerCase();
  }
  for (const f of ['/etc/machine-id', '/var/lib/dbus/machine-id']) if (fs.existsSync(f)) return fs.readFileSync(f, 'utf8').trim();
  throw new Error('Kompyuter identifikatorini o\'qib bo\'lmadi');
}
export function kompyuterKodi() {
  const h = crypto.createHash('sha256').update('video-tayyorlash|' + mashinaGuid()).digest();
  const s = base32(h).slice(0, 12);
  return `${s.slice(0, 4)}-${s.slice(4, 8)}-${s.slice(8, 12)}`;
}
export const kodTozala = (k) => String(k || '').toUpperCase().replace(/[^0-9A-Z]/g, '').replace(/O/g, '0').replace(/[IL]/g, '1')
  .replace(/^(.{4})(.{4})(.{4})$/, '$1-$2-$3');

// ---------- token (admin panel yasaydi) ----------
const tokenKaliti = (kod) => crypto.createHash('sha256').update('vt-token|' + kod).digest();
export function tokenYasa(kalitHex, kod, nom = '') {
  const iv = crypto.randomBytes(12);
  const c = crypto.createCipheriv('aes-256-gcm', tokenKaliti(kod), iv);
  const ochiq = Buffer.from(JSON.stringify({ k: kalitHex, m: kod, n: nom, s: new Date().toISOString().slice(0, 10) }));
  const shifr = Buffer.concat([c.update(ochiq), c.final()]);
  return 'VT1-' + Buffer.concat([iv, c.getAuthTag(), shifr]).toString('base64url');
}
export function tokenOch(token, kod) {
  const t = String(token).trim().replace(/\s+/g, '');
  if (!t.startsWith('VT1-')) throw new Error('Token «VT1-» bilan boshlanishi kerak — to\'liq nusxalanganini tekshiring.');
  const b = Buffer.from(t.slice(4), 'base64url');
  try {
    const d = crypto.createDecipheriv('aes-256-gcm', tokenKaliti(kod), b.subarray(0, 12));
    d.setAuthTag(b.subarray(12, 28));
    const j = JSON.parse(Buffer.concat([d.update(b.subarray(28)), d.final()]).toString('utf8'));
    if (j.m !== kod) throw new Error();
    return j;
  } catch {
    throw new Error(`Bu token shu kompyuter uchun emas (kompyuter kodi: ${kod}). Admin panelda aynan shu kod bilan token yasang.`);
  }
}

// ---------- paket: fayllar → arxiv → gzip → AES-256-GCM ----------
export function paketYasa(fayllar, kalitHex, malumot) {
  // fayllar: [{ yol: 'vosita/render.mjs', mazmun: Buffer }]
  const bosh = Buffer.from(JSON.stringify({ ...malumot, fayllar: fayllar.map((f) => ({ yol: f.yol, hajm: f.mazmun.length })) }));
  const len = Buffer.alloc(4); len.writeUInt32LE(bosh.length);
  const arxiv = zlib.gzipSync(Buffer.concat([len, bosh, ...fayllar.map((f) => f.mazmun)]), { level: 9 });
  const iv = crypto.randomBytes(12);
  const c = crypto.createCipheriv('aes-256-gcm', Buffer.from(kalitHex, 'hex'), iv);
  const shifr = Buffer.concat([c.update(arxiv), c.final()]);
  return Buffer.concat([Buffer.from('VTPK1'), iv, c.getAuthTag(), shifr]);
}
export function paketOch(buf, kalitHex) {
  if (buf.subarray(0, 5).toString() !== 'VTPK1') throw new Error('yuk/paket.bin buzilgan yoki eski');
  const d = crypto.createDecipheriv('aes-256-gcm', Buffer.from(kalitHex, 'hex'), buf.subarray(5, 17));
  d.setAuthTag(buf.subarray(17, 33));
  let arxiv;
  try { arxiv = zlib.gunzipSync(Buffer.concat([d.update(buf.subarray(33)), d.final()])); }
  catch { throw new Error('Paketni ochib bo\'lmadi — kalit mos emas (admin kalitni almashtirgan bo\'lsa, yangi token oling).'); }
  const n = arxiv.readUInt32LE(0);
  const bosh = JSON.parse(arxiv.subarray(4, 4 + n).toString('utf8'));
  let o = 4 + n;
  const fayllar = bosh.fayllar.map((f) => { const m = arxiv.subarray(o, o + f.hajm); o += f.hajm; return { yol: f.yol, mazmun: m }; });
  return { malumot: bosh, fayllar };
}

// ---------- ruxsat (cheklash ro'yxati GitHub'da) ----------
async function ruxsatOl() {
  // GitHub «main» ni bir necha daqiqa keshlaydi (raw ham, API ham). Shuning uchun avval git bilan main ning HOZIRGI commit'ini
  // olamiz va faylni shu commit bo'yicha o'qiymiz (commit manzili o'zgarmaydi — eski nusxa chiqmaydi). Git bo'lmasa — API, raw.
  const urllar = [];
  const ls = spawnSync('git', ['ls-remote', `https://github.com/${REPO}.git`, 'refs/heads/main'], { encoding: 'utf8', timeout: 15000, windowsHide: true });
  const sha = /^([0-9a-f]{40})\s/.exec(ls.stdout || '')?.[1];
  if (sha) urllar.push([`https://raw.githubusercontent.com/${REPO}/${sha}/ruxsat.json`, {}]);
  urllar.push([RUXSAT_API, { Accept: 'application/vnd.github.raw+json' }], [RUXSAT_URL + '?t=' + Date.now(), { 'Cache-Control': 'no-cache' }]);
  let xato;
  for (const [url, sarlavha] of urllar) {
    try {
      const r = await fetch(url, { signal: AbortSignal.timeout(10000), headers: { 'User-Agent': 'video-tayyorlash', ...sarlavha } });
      if (r.ok) return await r.json();
      xato = new Error('HTTP ' + r.status);
    } catch (e) { xato = e; }
  }
  throw xato;
}
const cheklanganmi = (rx, kod) => (rx?.cheklangan || []).map(kodTozala).includes(kod);

export async function tekshir({ majburiy = false, jim = false } = {}) {
  if (adminmi()) return true;
  const token = fs.existsSync(path.join(FAOL, 'token')) ? fs.readFileSync(path.join(FAOL, 'token'), 'utf8') : null;
  if (!token) to_xta('Bu kompyuter faollashtirilmagan. Claude\'ga ayting: «BOSHLASH.md ni o\'qib, faollashtir».');
  const kod = kompyuterKodi();
  tokenOch(token, kod);
  const holat = oqiJson(path.join(FAOL, 'holat.json'), {});
  if (!majburiy && holat.tekshirildi && Date.now() - Date.parse(holat.tekshirildi) < TEKSHIR_ORALIQ) return true;
  let rx;
  try { rx = await ruxsatOl(); }
  catch (e) {
    if (holat.tekshirildi && Date.now() - Date.parse(holat.tekshirildi) < OFLAYN_MUDDAT) {
      if (!jim) console.log(`(ruxsat tekshirilmadi — internet yo'q: ${e.message}; oflayn ishlash davom etadi)`);
      return true;
    }
    to_xta('Ruxsatni tekshirish uchun internet kerak (7 kundan beri tekshirilmagan). Internetga ulanib qayta urinib ko\'ring.');
  }
  if (cheklanganmi(rx, kod)) { olibTashla(); to_xta(`Bu kompyuter (${kod}) uchun ruxsat admin tomonidan cheklangan. Vositalar olib tashlandi.`); }
  yozJson(path.join(FAOL, 'holat.json'), { ...holat, tekshirildi: new Date().toISOString() });
  return true;
}
function to_xta(xabar) { console.error('RUXSAT YO\'Q: ' + xabar); process.exit(3); }

// Cheklanganda: paketdan kelgan fayllar, skill va yo'llanma o'chadi. Foydalanuvchi yasagan loyiha va videolar qoladi.
function olibTashla() {
  const royxat = oqiJson(path.join(FAOL, 'fayllar.json'), []);
  for (const y of royxat) fs.rmSync(path.join(ILDIZ, y), { force: true });
  for (const papka of ['vosita', 'skill', 'real-video/vosita']) {
    const p = path.join(ILDIZ, papka);
    if (fs.existsSync(p)) fs.rmSync(p, { recursive: true, force: true });
  }
  // bo'sh qolgan papkalar (foydalanuvchi fayli bor papkalar qoladi)
  const bosh = (p) => { for (const d of fs.readdirSync(p, { withFileTypes: true })) if (d.isDirectory() && d.name !== '.git') bosh(path.join(p, d.name)); if (p !== ILDIZ && !fs.readdirSync(p).length) fs.rmdirSync(p); };
  bosh(ILDIZ);
  skillOlib();
  fs.rmSync(FAOL, { recursive: true, force: true });
}

// ---------- fayllarni joylash ----------
function joyla(kalitHex) {
  if (!fs.existsSync(PAKET)) throw new Error('yuk/paket.bin topilmadi — repo to\'liq yuklanmagan');
  const { malumot, fayllar } = paketOch(fs.readFileSync(PAKET), kalitHex);
  const eski = new Set(oqiJson(path.join(FAOL, 'fayllar.json'), []));
  const lock = (y) => (fs.existsSync(path.join(ILDIZ, y)) ? crypto.createHash('sha1').update(fs.readFileSync(path.join(ILDIZ, y))).digest('hex') : '');
  const lockOldin = Object.fromEntries(['vosita/package-lock.json', 'real-video/vosita/package-lock.json'].map((y) => [y, lock(y)]));
  for (const f of fayllar) {
    const p = path.join(ILDIZ, f.yol);
    if (!p.startsWith(ILDIZ + path.sep)) throw new Error('paketda noto\'g\'ri yo\'l: ' + f.yol);
    fs.mkdirSync(path.dirname(p), { recursive: true });
    fs.writeFileSync(p, f.mazmun);
    eski.delete(f.yol);
  }
  for (const y of eski) fs.rmSync(path.join(ILDIZ, y), { force: true }); // yangi versiyada yo'q fayllar
  yozJson(path.join(FAOL, 'fayllar.json'), fayllar.map((f) => f.yol));
  const npmKerak = Object.entries(lockOldin).filter(([y, h]) => h !== lock(y)).map(([y]) => path.dirname(y));
  return { malumot, soni: fayllar.length, npmKerak };
}

// ---------- Claude skill va umumiy yo'llanma ----------
const claudePapka = () => path.join(os.homedir(), '.claude');
export function skillOrnat() {
  const manba = path.join(ILDIZ, 'skill', SKILL_NOMI);
  const S = path.join(claudePapka(), 'skills', SKILL_NOMI);
  if (fs.existsSync(S)) {
    const belgi = path.join(S, '.video-tayyorlash');
    if (!fs.existsSync(belgi)) {
      // zaxira skills/ dan TASHQARIGA — ichida qolsa Claude uni ikkinchi «reklama-video» deb yuklaydi
      const z = path.join(claudePapka(), 'skills-zaxira', `${SKILL_NOMI}-${Date.now()}`);
      fs.mkdirSync(path.dirname(z), { recursive: true }); fs.renameSync(S, z); console.log('eski skill zaxiraga: ' + z);
    }
    else fs.rmSync(S, { recursive: true, force: true });
  }
  fs.cpSync(manba, S, { recursive: true });
  fs.writeFileSync(path.join(S, '.video-tayyorlash'), ILDIZ);
  const yol = ILDIZ.replace(/\\/g, '/');
  const f = path.join(S, 'SKILL.md');
  fs.writeFileSync(f, fs.readFileSync(f, 'utf8').replaceAll('{{VIDEO}}', yol));
  // Boshqa loyihalardagi Claude ham bilsin: ~/.claude/CLAUDE.md ga qisqa yo'llanma
  const umumiy = path.join(claudePapka(), 'CLAUDE.md');
  const blok = `${BLOK_BOSHI}\n## Video va o'zbekcha ovoz\nVideo yasash (reklama, maslahat, Reels/YouTube, AI multfilm) yoki o'zbekcha ovoz kerak bo'lsa — avval\n\`${yol}/QOLLANMA.md\` ni o'qing va o'sha papkadagi vositalardan foydalaning (skill: \`${SKILL_NOMI}\`).\n${BLOK_OXIRI}`;
  let t = fs.existsSync(umumiy) ? fs.readFileSync(umumiy, 'utf8') : '';
  const re = new RegExp(`${BLOK_BOSHI}[\\s\\S]*?${BLOK_OXIRI}`);
  t = re.test(t) ? t.replace(re, blok) : (t.trimEnd() + (t.trim() ? '\n\n' : '') + blok + '\n');
  fs.mkdirSync(claudePapka(), { recursive: true });
  fs.writeFileSync(umumiy, t);
  return { skill: S, umumiy };
}
function skillOlib() {
  const S = path.join(claudePapka(), 'skills', SKILL_NOMI);
  // Faqat shu papka o'rnatgan skill o'chadi (boshqa papkadagi nusxa o'rnatgan bo'lsa — tegilmaydi)
  const belgi = path.join(S, '.video-tayyorlash');
  if (!fs.existsSync(belgi) || fs.readFileSync(belgi, 'utf8').trim() !== ILDIZ) return;
  fs.rmSync(S, { recursive: true, force: true });
  const umumiy = path.join(claudePapka(), 'CLAUDE.md');
  if (fs.existsSync(umumiy)) {
    const t = fs.readFileSync(umumiy, 'utf8').replace(new RegExp(`\\n*${BLOK_BOSHI}[\\s\\S]*?${BLOK_OXIRI}\\n?`), '\n');
    fs.writeFileSync(umumiy, t);
  }
}

function npmCi(papkalar) {
  for (const p of papkalar) {
    console.log(`npm ci: ${p}`);
    const r = spawnSync('npm', ['ci', '--no-audit', '--no-fund'], { cwd: path.join(ILDIZ, p), stdio: 'inherit', shell: true });
    if (r.status) throw new Error(`npm ci yiqildi (${p})`);
  }
}

// ---------- buyruqlar ----------
async function asosiy() {
  const [buyruq, ...arg] = process.argv.slice(2);
  if (buyruq === 'kod') {
    const kod = kompyuterKodi();
    console.log(`\nKompyuter kodi:  ${kod}\n\nShu kodni admin panelga yozing — u token beradi. Tokenni Claude chatiga yuboring.`);
    return;
  }
  if (buyruq === 'faollashtir') {
    if (adminmi()) throw new Error('Bu admin kompyuteri (admin/.sir/kalit.json bor) — bu yerda manba fayllar turadi, faollashtirish kerak emas.');
    const token = arg.join('');
    if (!token) throw new Error('Foydalanish: node ochar.mjs faollashtir <token>');
    const kod = kompyuterKodi();
    const t = tokenOch(token, kod);
    let rx = null;
    try { rx = await ruxsatOl(); } catch (e) { console.log(`(ruxsat ro'yxati olinmadi: ${e.message} — keyinroq tekshiriladi)`); }
    if (cheklanganmi(rx, kod)) throw new Error(`Bu kompyuter (${kod}) admin tomonidan cheklangan.`);
    const { malumot, soni } = joyla(t.k);
    fs.mkdirSync(FAOL, { recursive: true });
    fs.writeFileSync(path.join(FAOL, 'token'), token.trim());
    yozJson(path.join(FAOL, 'holat.json'), { kod, nom: t.n, faollashdi: new Date().toISOString(), versiya: malumot.versiya, ...(rx ? { tekshirildi: new Date().toISOString() } : {}) });
    console.log(`\nFAOLLASHDI: ${kod}${t.n ? ` («${t.n}»)` : ''} · versiya ${malumot.versiya} (${malumot.sana}) · ${soni} ta fayl ochildi.`);
    console.log('Keyingi qadam: powershell -ExecutionPolicy Bypass -File ornat.ps1');
    return;
  }
  if (buyruq === 'tekshir') { await tekshir({ majburiy: arg.includes('--hozir'), jim: arg.includes('--jim') }); if (!arg.includes('--jim')) console.log('ruxsat bor'); return; }
  if (buyruq === 'yangila') {
    if (adminmi()) throw new Error('Admin kompyuterida yangilash kerak emas — yangi versiya admin paneldan chiqariladi.');
    await tekshir({ majburiy: true });
    if (fs.existsSync(path.join(ILDIZ, '.git'))) {
      const r = spawnSync('git', ['-C', ILDIZ, 'pull', '--ff-only'], { stdio: 'inherit' });
      if (r.status) throw new Error('git pull yiqildi');
    } else console.log('(.git yo\'q — yuk/paket.bin ni qo\'lda yangilang)');
    const token = fs.readFileSync(path.join(FAOL, 'token'), 'utf8');
    const t = tokenOch(token, kompyuterKodi());
    const eski = oqiJson(path.join(FAOL, 'holat.json'), {});
    const { malumot, soni, npmKerak } = joyla(t.k);
    yozJson(path.join(FAOL, 'holat.json'), { ...eski, versiya: malumot.versiya });
    if (npmKerak.length) npmCi(npmKerak);
    const s = skillOrnat();
    console.log(`\nYANGILANDI: versiya ${eski.versiya ?? '?'} → ${malumot.versiya} (${malumot.sana}), ${soni} ta fayl. Skill: ${s.skill}`);
    if (malumot.izoh) console.log('Nima yangi: ' + malumot.izoh);
    return;
  }
  if (buyruq === 'skill') { await tekshir(); const s = skillOrnat(); console.log(`skill: ${s.skill}\nyo'llanma: ${s.umumiy}`); return; }
  if (buyruq === 'holat') {
    if (adminmi()) { console.log('admin kompyuteri (manba fayllar shu yerda)'); return; }
    const h = oqiJson(path.join(FAOL, 'holat.json'));
    console.log(h ? JSON.stringify(h, null, 2) : `faollashtirilmagan (kompyuter kodi: ${kompyuterKodi()})`);
    return;
  }
  console.log(fs.readFileSync(import.meta.filename, 'utf8').split('\n').filter((s) => s.startsWith('//')).slice(0, 8).join('\n'));
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  asosiy().catch((e) => { console.error('XATO: ' + e.message); process.exit(1); });
}
