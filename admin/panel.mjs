// Admin panel: kompyuterlarga token berish, cheklash, yangi versiya chiqarish. Faqat admin kompyuterida ishlaydi.
//   node admin/panel.mjs [--port 8790] [--och]     — panel (http://localhost:8790)
//   node admin/panel.mjs --yangi-kalit             — birinchi marta: asosiy kalitni yaratadi (admin/.sir/kalit.json)
//   node admin/panel.mjs --nashr "izoh"            — panelsiz: paketni yig'ib, GitHub'ga yuborish
//   node admin/panel.mjs --tarkib                  — paketga nima kiradi (hech narsa yozmaydi)
// Kalit (admin/.sir/kalit.json) git'ga KETMAYDI. Uni fleshkaga zaxiralang: yo'qolsa, yangi kalit va hamma kompyuterga yangi token kerak bo'ladi.
import fs from 'fs';
import http from 'http';
import path from 'path';
import crypto from 'crypto';
import { spawnSync, spawn } from 'child_process';
import { ILDIZ, REPO, tokenYasa, kodTozala, kompyuterKodi, paketYasa, paketOch } from '../ochar.mjs';

const SIR = path.join(ILDIZ, 'admin', '.sir');
const KALIT = path.join(SIR, 'kalit.json');
const ROYXAT = path.join(SIR, 'kompyuterlar.json');
const RUXSAT = path.join(ILDIZ, 'ruxsat.json');
const PAKET = path.join(ILDIZ, 'yuk', 'paket.bin');
const VERSIYA = path.join(ILDIZ, 'yuk', 'versiya.json');
const OCHIQ = new Set(['README.md', 'BOSHLASH.md', 'ochar.mjs', 'ruxsat.json', 'ADMIN-PANEL.bat', '.gitignore', '.gitattributes']);

const oqi = (f, sukut) => { try { return JSON.parse(fs.readFileSync(f, 'utf8')); } catch { return sukut; } };
const yoz = (f, d) => { fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, JSON.stringify(d, null, 2) + '\n'); };
const kalit = () => oqi(KALIT, null)?.kalit;
const bugun = () => new Date().toISOString().slice(0, 10);

function git(...arg) {
  const r = spawnSync('git', ['-C', ILDIZ, ...arg], { encoding: 'utf8' });
  return { ok: r.status === 0, chiqish: ((r.stdout || '') + (r.stderr || '')).trim() };
}
function yubor(fayllar, xabar) {
  const a = git('add', '--', ...fayllar);
  if (!a.ok) return { ok: false, chiqish: a.chiqish };
  if (git('diff', '--cached', '--quiet').ok) return { ok: true, chiqish: 'o\'zgarish yo\'q' };
  const c = git('commit', '-m', xabar);
  if (!c.ok) return c;
  const p = git('push');
  return { ok: p.ok, chiqish: p.ok ? 'GitHub\'ga yuborildi' : 'commit qilindi, lekin push yiqildi:\n' + p.chiqish };
}

// ---------- ruxsat.json (ochiq, GitHub'da) ----------
function ruxsatYangila() {
  const cheklangan = oqi(ROYXAT, []).filter((k) => k.holat === 'cheklangan').map((k) => k.kod).sort();
  yoz(RUXSAT, { _izoh: 'Admin cheklagan kompyuter kodlari. Admin panel yangilaydi — qo\'lda o\'zgartirmang.', yangilandi: new Date().toISOString(), cheklangan });
}

// ---------- paket ----------
function andoza(a) { return new RegExp('^' + a.replace(/[.+^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '.*').replace(/\?/g, '.') + '$', 'i'); }
export function tarkibYigla() {
  const t = oqi(path.join(ILDIZ, 'admin', 'tarkib.json'));
  const papkaTashla = new Set(t.tashla.papkalar.map((s) => s.toLowerCase()));
  const faylTashla = t.tashla.fayllar.map(andoza);
  const fayllar = [], yoq = [];
  const qosh = (nisbiy) => {
    const p = path.join(ILDIZ, nisbiy);
    const st = fs.statSync(p);
    if (st.isDirectory()) {
      for (const d of fs.readdirSync(p).sort()) {
        const st2 = fs.statSync(path.join(p, d));
        if (st2.isDirectory() ? papkaTashla.has(d.toLowerCase()) : faylTashla.some((r) => r.test(d))) continue;
        qosh(nisbiy + '/' + d);
      }
    } else {
      if (OCHIQ.has(nisbiy)) throw new Error(`${nisbiy} ochiq fayl — paketga kirmaydi`);
      fayllar.push({ yol: nisbiy, mazmun: fs.readFileSync(p) });
    }
  };
  for (const n of t.qosh) { if (fs.existsSync(path.join(ILDIZ, n))) qosh(n); else yoq.push(n); }
  return { fayllar, yoq };
}
function nashr(izoh = '', { gitsiz = false } = {}) {
  const k = kalit();
  if (!k) throw new Error('kalit yo\'q');
  const { fayllar, yoq } = tarkibYigla();
  const eski = oqi(VERSIYA, { versiya: 0 });
  const malumot = { versiya: eski.versiya + 1, sana: bugun(), izoh };
  const buf = paketYasa(fayllar, k, malumot);
  if (buf.length > 95 * 1024 * 1024) throw new Error(`Paket ${(buf.length / 1048576).toFixed(1)} MB — GitHub 100 MB dan katta faylni qabul qilmaydi. admin/tarkib.json dan nimanidir olib tashlang.`);
  paketOch(buf, k); // ochilishini tekshirish
  fs.mkdirSync(path.dirname(PAKET), { recursive: true });
  fs.writeFileSync(PAKET, buf);
  const hajm = fayllar.reduce((s, f) => s + f.mazmun.length, 0);
  yoz(VERSIYA, { ...malumot, fayllar: fayllar.length, hajm_mb: +(buf.length / 1048576).toFixed(2), sha256: crypto.createHash('sha256').update(buf).digest('hex') });
  const g = gitsiz ? { ok: true, chiqish: "git o'tkazildi (--gitsiz)" } : yubor(['yuk/paket.bin', 'yuk/versiya.json', 'admin/tarkib.json'], `versiya ${malumot.versiya}${izoh ? ': ' + izoh : ''}`);
  return { ...malumot, fayllar: fayllar.length, asl_mb: +(hajm / 1048576).toFixed(1), paket_mb: +(buf.length / 1048576).toFixed(1), yoq, git: g };
}

// ---------- HTTP ----------
function holat() {
  const v = oqi(VERSIYA, null);
  let ozgargan = null;
  if (v && fs.existsSync(PAKET)) {
    // Paket chiqqandan keyin o'zgargan manba fayllar (yangi versiya chiqarish kerakmi?)
    const vaqt = fs.statSync(PAKET).mtimeMs;
    try { ozgargan = tarkibYigla().fayllar.filter((f) => fs.statSync(path.join(ILDIZ, f.yol)).mtimeMs > vaqt).map((f) => f.yol).slice(0, 30); } catch { }
  }
  return {
    kalitBor: !!kalit(), kalitYoli: KALIT, repo: REPO, ozKodi: kompyuterKodi(),
    kompyuterlar: oqi(ROYXAT, []), versiya: v, ozgargan,
    remote: git('remote', 'get-url', 'origin').chiqish, yuborilmagan: git('log', '--oneline', '@{u}..').chiqish,
  };
}
const API = {
  holat: () => holat(),
  qosh: ({ kod, nom }) => {
    const k = kalit(); if (!k) throw new Error('kalit yo\'q');
    kod = kodTozala(kod);
    if (!/^[0-9A-Z]{4}-[0-9A-Z]{4}-[0-9A-Z]{4}$/.test(kod)) throw new Error('Kompyuter kodi XXXX-XXXX-XXXX ko\'rinishida bo\'lishi kerak');
    const r = oqi(ROYXAT, []);
    let yozuv = r.find((x) => x.kod === kod);
    if (!yozuv) { yozuv = { kod, nom: nom || '', qoshildi: bugun(), holat: 'faol' }; r.push(yozuv); }
    else if (nom) yozuv.nom = nom;
    yozuv.token_berildi = bugun();
    yoz(ROYXAT, r);
    return { kod, token: tokenYasa(k, kod, yozuv.nom) };
  },
  token: ({ kod }) => {
    const k = kalit(); if (!k) throw new Error('kalit yo\'q');
    const y = oqi(ROYXAT, []).find((x) => x.kod === kod);
    if (!y) throw new Error('topilmadi');
    return { kod, token: tokenYasa(k, kod, y.nom) };
  },
  nomla: ({ kod, nom }) => { const r = oqi(ROYXAT, []); const y = r.find((x) => x.kod === kod); if (y) { y.nom = nom; yoz(ROYXAT, r); } return { ok: true }; },
  cheklash: ({ kod, cheklansin }) => {
    const r = oqi(ROYXAT, []); const y = r.find((x) => x.kod === kod);
    if (!y) throw new Error('topilmadi');
    y.holat = cheklansin ? 'cheklangan' : 'faol'; y.ozgardi = bugun();
    yoz(ROYXAT, r); ruxsatYangila();
    return { git: yubor(['ruxsat.json'], `ruxsat: ${kod} ${cheklansin ? 'cheklandi' : 'qayta yoqildi'}`) };
  },
  nashr: ({ izoh }) => nashr(izoh),
  yubor: () => { const p = git('push'); return { git: { ok: p.ok, chiqish: p.chiqish || 'yuborildi' } }; },
};

function server(port, och) {
  const s = http.createServer(async (req, res) => {
    const javob = (kod, d, tur = 'application/json; charset=utf-8') => { res.writeHead(kod, { 'Content-Type': tur, 'Cache-Control': 'no-store' }); res.end(typeof d === 'string' ? d : JSON.stringify(d)); };
    try {
      // Faqat shu kompyuterdan (boshqa sayt brauzer orqali so'rov yuborolmasin)
      if (req.headers.origin && !/^http:\/\/(localhost|127\.0\.0\.1):\d+$/.test(req.headers.origin)) return javob(403, { xato: 'ruxsat yo\'q' });
      const url = new URL(req.url, 'http://x');
      if (req.method === 'GET' && url.pathname === '/') return javob(200, fs.readFileSync(path.join(ILDIZ, 'admin', 'panel.html'), 'utf8'), 'text/html; charset=utf-8');
      const nom = url.pathname.replace(/^\/api\//, '');
      if (url.pathname.startsWith('/api/') && API[nom] && (req.method === 'POST' || nom === 'holat')) {
        let tana = ''; for await (const b of req) tana += b;
        if (req.method === 'POST' && req.headers['content-type'] !== 'application/json') return javob(415, { xato: 'json kerak' });
        return javob(200, await API[nom](tana ? JSON.parse(tana) : {}));
      }
      javob(404, { xato: 'topilmadi' });
    } catch (e) { javob(500, { xato: e.message }); }
  });
  s.listen(port, '127.0.0.1', () => {
    const u = `http://localhost:${port}`;
    console.log(`Admin panel: ${u}  (to'xtatish — shu oynani yoping yoki Ctrl+C)`);
    if (och) spawn('cmd', ['/c', 'start', '', u], { detached: true, stdio: 'ignore' }).unref();
  });
}

const arg = process.argv.slice(2);
const ol = (k, s) => (arg.includes(k) ? arg[arg.indexOf(k) + 1] : s);
if (arg.includes('--yangi-kalit')) {
  if (fs.existsSync(KALIT)) { console.error(`Kalit allaqachon bor: ${KALIT}\nYangisi kerak bo'lsa — eskisini o'zingiz ko'chiring (hamma tokenlar ishlamay qoladi).`); process.exit(1); }
  yoz(KALIT, { kalit: crypto.randomBytes(32).toString('hex'), yaratildi: new Date().toISOString() });
  if (!fs.existsSync(ROYXAT)) yoz(ROYXAT, []);
  ruxsatYangila();
  console.log(`Kalit yaratildi: ${KALIT}\nUni fleshkaga zaxiralang.`);
} else if (arg.includes('--tarkib')) {
  // Paketga nima kiradi (hech narsa yozmaydi): eng katta 25 fayl va papkalar bo'yicha jami
  const { fayllar, yoq } = tarkibYigla();
  const mb = (n) => (n / 1048576).toFixed(2) + ' MB';
  const papka = {};
  for (const f of fayllar) { const p = f.yol.split('/').slice(0, f.yol.startsWith('real-video/loyihalar/') ? 3 : /^(loyihalar|real-video)\//.test(f.yol) ? 2 : 1).join('/'); papka[p] = (papka[p] || 0) + f.mazmun.length; }
  console.log(Object.entries(papka).sort((a, b) => b[1] - a[1]).map(([p, n]) => `${mb(n).padStart(10)}  ${p}`).join('\n'));
  console.log('\neng kattalari:\n' + fayllar.sort((a, b) => b.mazmun.length - a.mazmun.length).slice(0, 25).map((f) => `${mb(f.mazmun.length).padStart(10)}  ${f.yol}`).join('\n'));
  console.log(`\njami: ${fayllar.length} ta fayl, ${mb(fayllar.reduce((s, f) => s + f.mazmun.length, 0))}${yoq.length ? '\ntopilmadi: ' + yoq.join(', ') : ''}`);
} else if (arg.includes('--nashr')) {
  console.log(JSON.stringify(nashr(ol('--nashr', ''), { gitsiz: arg.includes('--gitsiz') }), null, 2));
} else {
  if (!kalit()) console.log(`DIQQAT: kalit topilmadi (${KALIT}). Zaxiradagi kalit.json ni shu yerga qo'ying yoki: node admin/panel.mjs --yangi-kalit`);
  server(Number(ol('--port', 8790)), arg.includes('--och'));
}
