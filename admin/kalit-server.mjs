// Kalit serveri (aicoder.uz/kalit): admin panel (parol bilan) va kompyuterlar uchun ruxsat tekshiruvi.
// Prod'da konteynerda ishlaydi: node /app/kalit-server.mjs   (DATA=/data, PORT=8790, ORIGIN=https://aicoder.uz)
//   GET  /kalit/admin              — panel (kirish sahifasi)
//   POST /kalit/tekshir {kod, v}   — kompyuterlar so'raydi: {holat: faol|cheklangan|nomalum}; oxirgi ko'rilgan vaqt yoziladi
//   /kalit/api/*                   — panel API (sessiya cookie bilan)
// Ma'lumot (DATA): kalit.json (asosiy kalit), kompyuterlar.json, parol.json (scrypt), sozlash.json (bir martalik o'rnatish kodi).
// Birinchi parol: sozlash.json dagi kod bilan /kalit/admin da o'rnatiladi, keyin kod o'chadi.
import fs from 'fs';
import http from 'http';
import path from 'path';
import crypto from 'crypto';
// ochar.mjs: serverda yonida (/app), repoda bir papka yuqorida
const { tokenYasa, kodTozala } = await import(fs.existsSync(path.join(import.meta.dirname, 'ochar.mjs')) ? './ochar.mjs' : '../ochar.mjs');

const DATA = process.env.DATA || '/data';
const PORT = Number(process.env.PORT || 8790);
const ORIGIN = process.env.ORIGIN || 'https://aicoder.uz';
const BOSH = '/kalit';
const F = (n) => path.join(DATA, n);
const SESSIYA_UMRI = 12 * 3600e3;

const oqi = (n, sukut) => { try { return JSON.parse(fs.readFileSync(F(n), 'utf8')); } catch { return sukut; } };
const yoz = (n, d) => { const t = F(n) + '.tmp'; fs.writeFileSync(t, JSON.stringify(d, null, 2) + '\n', { mode: 0o600 }); fs.renameSync(t, F(n)); };
const kalit = () => oqi('kalit.json', null)?.kalit;
const bugun = () => new Date().toISOString().slice(0, 10);
const log = (...a) => console.log(new Date().toISOString(), ...a);

// ---------- parol ----------
const xesh = (parol, tuz) => crypto.scryptSync(parol, tuz, 64, { N: 1 << 15, r: 8, p: 1, maxmem: 64 << 20 }).toString('hex');
const tengmi = (a, b) => a.length === b.length && crypto.timingSafeEqual(Buffer.from(a), Buffer.from(b));
function parolTogrimi(parol) {
  const p = oqi('parol.json', null);
  return !!p && tengmi(xesh(String(parol), p.tuz), p.xesh);
}
function parolQoy(parol) {
  if (String(parol).length < 12) throw xato(400, 'Parol kamida 12 belgi bo\'lsin');
  const tuz = crypto.randomBytes(16).toString('hex');
  yoz('parol.json', { tuz, xesh: xesh(String(parol), tuz), ozgardi: new Date().toISOString() });
}

// ---------- sessiya va cheklovlar ----------
const sessiyalar = new Map(); // id -> muddat
const urinish = new Map();    // ip -> [vaqtlar]
let umumiyXato = [];
function urinishBor(ip) {
  const t = Date.now();
  const ro = (urinish.get(ip) || []).filter((x) => t - x < 15 * 60e3);
  umumiyXato = umumiyXato.filter((x) => t - x < 3600e3);
  urinish.set(ip, ro);
  return ro.length < 5 && umumiyXato.length < 30;
}
function xatoYoz(ip) { urinish.set(ip, [...(urinish.get(ip) || []), Date.now()]); umumiyXato.push(Date.now()); }
const tekshirSoni = new Map(); // ip -> [vaqtlar] (ochiq /tekshir uchun)
function tekshirRuxsat(ip) {
  const t = Date.now(); const ro = (tekshirSoni.get(ip) || []).filter((x) => t - x < 3600e3);
  ro.push(t); tekshirSoni.set(ip, ro); return ro.length <= 120;
}
setInterval(() => { const t = Date.now(); for (const [k, v] of sessiyalar) if (v < t) sessiyalar.delete(k); urinish.clear(); tekshirSoni.clear(); }, 6 * 3600e3).unref();

function cookie(req, nom) { return (req.headers.cookie || '').split(/;\s*/).map((c) => c.split('=')).find(([k]) => k === nom)?.[1]; }
function sessiyami(req) { const id = cookie(req, 'kalit_s'); const m = id && sessiyalar.get(id); return !!m && m > Date.now(); }
function sessiyaOch(res) {
  const id = crypto.randomBytes(32).toString('base64url');
  sessiyalar.set(id, Date.now() + SESSIYA_UMRI);
  res.setHeader('Set-Cookie', `kalit_s=${id}; Path=${BOSH}; HttpOnly; Secure; SameSite=Strict; Max-Age=${SESSIYA_UMRI / 1000}`);
}
const xato = (kod, xabar) => Object.assign(new Error(xabar), { kod });

// ---------- kompyuterlar ----------
const royxat = () => oqi('kompyuterlar.json', []);
const topil = (r, kod) => { const y = r.find((x) => x.kod === kod); if (!y) throw xato(404, 'topilmadi'); return y; };
const API = {
  holat: () => ({ kompyuterlar: royxat(), kalitBor: !!kalit() }),
  qosh: ({ kod, nom }) => {
    const k = kalit(); if (!k) throw xato(500, 'serverda asosiy kalit yo\'q');
    kod = kodTozala(kod);
    if (!/^[0-9A-Z]{4}-[0-9A-Z]{4}-[0-9A-Z]{4}$/.test(kod)) throw xato(400, 'Kompyuter kodi XXXX-XXXX-XXXX ko\'rinishida bo\'lishi kerak');
    const r = royxat();
    let y = r.find((x) => x.kod === kod);
    if (!y) { y = { kod, nom: String(nom || '').slice(0, 80), qoshildi: bugun(), holat: 'faol' }; r.push(y); }
    else if (nom) y.nom = String(nom).slice(0, 80);
    y.token_berildi = bugun();
    yoz('kompyuterlar.json', r);
    log('token berildi', kod);
    return { kod, token: tokenYasa(k, kod, y.nom) };
  },
  token: ({ kod }) => { const k = kalit(); const y = topil(royxat(), kod); return { kod, token: tokenYasa(k, kod, y.nom) }; },
  nomla: ({ kod, nom }) => { const r = royxat(); topil(r, kod).nom = String(nom || '').slice(0, 80); yoz('kompyuterlar.json', r); return { ok: true }; },
  cheklash: ({ kod, cheklansin }) => {
    const r = royxat(); const y = topil(r, kod);
    y.holat = cheklansin ? 'cheklangan' : 'faol'; y.ozgardi = new Date().toISOString();
    yoz('kompyuterlar.json', r);
    log(cheklansin ? 'cheklandi' : 'qayta yoqildi', kod);
    return { ok: true, holat: y.holat };
  },
  parol: ({ eski, yangi }) => { if (!parolTogrimi(eski)) throw xato(403, 'Eski parol noto\'g\'ri'); parolQoy(yangi); sessiyalar.clear(); return { ok: true }; },
};

// ---------- HTTP ----------
const SARLAVHA = {
  'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff', 'X-Frame-Options': 'DENY', 'Referrer-Policy': 'no-referrer',
  'Content-Security-Policy': "default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; connect-src 'self'; img-src 'self' data:; base-uri 'none'; form-action 'none'; frame-ancestors 'none'",
};
const HTML = fs.readFileSync(path.join(import.meta.dirname, 'kalit.html'), 'utf8');

async function tanaOl(req) {
  let t = ''; for await (const b of req) { t += b; if (t.length > 10000) throw xato(413, 'katta'); }
  try { return t ? JSON.parse(t) : {}; } catch { throw xato(400, 'json noto\'g\'ri'); }
}

http.createServer(async (req, res) => {
  const ip = req.headers['x-real-ip'] || req.socket.remoteAddress;
  const javob = (kod, d, tur = 'application/json; charset=utf-8') => { res.writeHead(kod, { ...SARLAVHA, 'Content-Type': tur }); res.end(typeof d === 'string' ? d : JSON.stringify(d)); };
  try {
    const url = new URL(req.url, 'http://x');
    const p = url.pathname;
    if (req.method === 'GET' && (p === BOSH || p === BOSH + '/')) { res.writeHead(302, { Location: BOSH + '/admin' }); return res.end(); }
    if (req.method === 'GET' && p === BOSH + '/admin') return javob(200, HTML, 'text/html; charset=utf-8');
    if (req.method !== 'POST') return javob(404, { xato: 'topilmadi' });
    if (req.headers['content-type'] !== 'application/json') return javob(415, { xato: 'json kerak' });
    if (req.headers.origin && req.headers.origin !== ORIGIN) return javob(403, { xato: 'ruxsat yo\'q' });
    const tana = await tanaOl(req);

    // Kompyuterlar (ochiq): ruxsat bormi + oxirgi ko'rilgan vaqt
    if (p === BOSH + '/tekshir') {
      if (!tekshirRuxsat(ip)) return javob(429, { xato: 'juda ko\'p so\'rov' });
      const kod = kodTozala(tana.kod);
      const r = royxat(); const y = r.find((x) => x.kod === kod);
      if (!y) return javob(200, { holat: 'nomalum' });
      y.korildi = new Date().toISOString(); y.ip = String(ip).slice(0, 45); if (tana.v) y.versiya = Number(tana.v) || y.versiya;
      yoz('kompyuterlar.json', r);
      return javob(200, { holat: y.holat });
    }

    // Kirish
    if (p === BOSH + '/api/kirish' || p === BOSH + '/api/sozla') {
      if (!urinishBor(ip)) { log('kirish bloklandi', ip); return javob(429, { xato: 'Ko\'p noto\'g\'ri urinish. 15 daqiqadan keyin qayta urining.' }); }
      if (p.endsWith('/sozla')) {
        const s = oqi('sozlash.json', null);
        if (oqi('parol.json', null) || !s) return javob(400, { xato: 'Parol allaqachon o\'rnatilgan' });
        if (!tengmi(xesh(String(tana.kod || '').trim(), s.tuz), s.xesh)) { xatoYoz(ip); return javob(403, { xato: 'O\'rnatish kodi noto\'g\'ri' }); }
        parolQoy(tana.parol); fs.rmSync(F('sozlash.json'), { force: true });
        log('parol o\'rnatildi', ip); sessiyaOch(res); return javob(200, { ok: true });
      }
      if (!parolTogrimi(tana.parol || '')) { xatoYoz(ip); log('noto\'g\'ri parol', ip); await new Promise((r) => setTimeout(r, 800)); return javob(403, { xato: 'Parol noto\'g\'ri' }); }
      urinish.delete(ip); log('kirdi', ip); sessiyaOch(res); return javob(200, { ok: true });
    }
    if (p === BOSH + '/api/chiqish') {
      const id = cookie(req, 'kalit_s'); if (id) sessiyalar.delete(id);
      res.setHeader('Set-Cookie', `kalit_s=; Path=${BOSH}; HttpOnly; Secure; SameSite=Strict; Max-Age=0`);
      return javob(200, { ok: true });
    }
    if (p === BOSH + '/api/boshlash') return javob(200, { parolBor: !!oqi('parol.json', null), kirgan: sessiyami(req) });

    const nom = p.slice((BOSH + '/api/').length);
    if (!p.startsWith(BOSH + '/api/') || !API[nom]) return javob(404, { xato: 'topilmadi' });
    if (!sessiyami(req)) return javob(401, { xato: 'kirish kerak' });
    return javob(200, await API[nom](tana));
  } catch (e) {
    if (!e.kod) log('xato', e.message);
    javob(e.kod || 500, { xato: e.kod ? e.message : 'server xatosi' });
  }
}).listen(PORT, '0.0.0.0', () => log(`kalit serveri: ${PORT}`));
