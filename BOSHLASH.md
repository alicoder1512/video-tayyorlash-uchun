# BOSHLASH — Claude uchun o'rnatish tartibi

Foydalanuvchi senga `https://github.com/alicoder1512/video-tayyorlash-uchun` havolasini berib, «o'rnat», «pull qil»,
«ishni boshla» kabi so'radi. Sen shu kompyuterga video tayyorlash vositalarini o'rnatasan. O'zbekcha, qisqa va aniq yoz.
Har qadamda nima qilayotganingni bir gap bilan ayt. Faqat Windows 10/11.

Repo ochiq, lekin asosiy fayllar `yuk/paket.bin` ichida shifrlangan. Ularni admin beradigan **token** ochadi. Token faqat
shu kompyuter uchun yasaladi. Tokenni qayta chatga yozma, logga chiqarma va himoyani chetlab o'tishga urinma.

## 0. Avval savollar (AskUserQuestion, bitta oynada)

1. **Qayerga o'rnatamiz?** Variantlar: joriy papka ichida `video-tayyorlash-uchun` (tavsiya), `D:\video-tayyorlash-uchun`
   yoki boshqa joy. Diskda kamida 3 GB bo'sh joy bo'lsin (`Get-PSDrive`). Yetmasa, ayt va boshqa disk so'ra.
2. **O'zbekcha whisper modeli (~1,5 GB)**: internetdan yuklaymizmi yoki fleshkada `navaistt_v2_medium_ct2` papkasi bormi?
   Bor bo'lsa, yo'lini so'ra (ichida `model.bin` bo'lishi kerak).

Papkada `ochar.mjs` va `.faol\token` allaqachon bo'lsa, bu kompyuter faollashgan bo'ladi. Unda 1–4-qadamlarni o'tkazib yubor:
`node "<papka>\ochar.mjs" yangila` ni ishga tushir, keyin 5-qadamga o't (yoki faqat yangilash so'ralgan bo'lsa, shu yerda tugat).

## 1. Kerakli dasturlar

PowerShell'da tekshir: `winget --version`, `git --version`, `node --version` (20+ kerak).
Yo'qlarini **ruxsat so'rab** winget bilan o'rnat:

```powershell
winget install --id Git.Git -e --accept-source-agreements --accept-package-agreements
```
```powershell
winget install --id OpenJS.NodeJS.LTS -e --accept-source-agreements --accept-package-agreements
```

O'rnatgach PATH'ni yangila: `$env:Path = [Environment]::GetEnvironmentVariable('Path','Machine') + ';' + [Environment]::GetEnvironmentVariable('Path','User')`.
winget yo'q bo'lsa, foydalanuvchiga «Microsoft Store → App Installer» ni o'rnatishni ayt yoki git-scm.com va nodejs.org dan
o'rnatishni so'ra. Microsoft Edge ham kerak (render Edge orqali ishlaydi). Edge Windows'da odatda bor bo'ladi.
GitHub hisobi va `gh` kerak emas, chunki repo ochiq.

## 2. Yuklab olish

```powershell
git clone --depth 1 https://github.com/alicoder1512/video-tayyorlash-uchun.git "<PAPKA>"
```
`--depth 1` faqat oxirgi versiyani oladi (~25 MB). Busiz eski versiyalarning hammasi ham yuklanadi va har versiya ~22 MB
qo'shadi. Keyingi yangilashlar (`ochar.mjs yangila` → `git pull`) shu qisqa klonda ham ishlaydi.

**Zip bilan berilgan bo'lsa** (GitHub sekin bo'lganda admin ikkita zip beradi, `admin/zip-yasa.mjs` yasaydi):
- `video-tayyorlash-uchun.zip` — shu reponing o'zi (`.git` bilan). Clone o'rniga uni tanlangan joyga oching:
  ichidagi `video-tayyorlash-uchun` papkasi = `<PAPKA>`. Internet bo'lsa `git -C "<PAPKA>" pull` bilan oxirgi versiyaga keltiring.
- `modellar.zip` — ochiq modellar. Oching; `navaistt_v2_medium_ct2` → 5-qadamda `-ModelManba`, `gapiring\edge` → pastdagicha.

Whisper modeli (~1,5 GB) fleshkada yoki zip'da berilgan bo'lsa, avval ochib, papka yo'lini 5-qadamda `-ModelManba` ga
bering. Gapiring modeli (`edge` papkasi, ~117 MB) berilgan bo'lsa, uni `<PAPKA>\real-video\kesh\gapiring\edge` ga ko'chiring:
shunda u internetdan yuklanmaydi.

## 3. Kompyuter kodi va token

```powershell
node "<PAPKA>\ochar.mjs" kod
```
Chiqqan kodni (`XXXX-XXXX-XXXX`) foydalanuvchiga katta qilib ko'rsat va shunday yoz:
«Shu kodni adminga yuboring (yoki https://aicoder.uz/kalit/admin ga o'zingiz yozing). Admin bergan tokenni shu chatga tashlang.»
Token kelguncha kut. Token `VT1-` bilan boshlanadi.

## 4. Faollashtirish

```powershell
node "<PAPKA>\ochar.mjs" faollashtir <TOKEN>
```
`FAOLLASHDI … ta fayl ochildi` chiqishi kerak. Xatolar:

| Xabar | Nima qilish |
|---|---|
| «Bu token shu kompyuter uchun emas» | token boshqa kod bilan yasalgan. Kodni qayta ko'rsatib, yangi token so'ra |
| «admin tomonidan cheklangan» | admin bu kompyuterni cheklagan. Foydalanuvchiga ayt, boshqa ish qilma |
| «Token «VT1-» bilan boshlanishi kerak» | token to'liq nusxalanmagan. Qayta yuborishni so'ra |
| «Paketni ochib bo'lmadi — kalit mos emas» | admin kalitni almashtirgan. Yangi token kerak |

## 5. O'rnatish skripti

```powershell
powershell -ExecutionPolicy Bypass -File "<PAPKA>\ornat.ps1"                      # model internetdan
powershell -ExecutionPolicy Bypass -File "<PAPKA>\ornat.ps1" -ModelManba "<papka>"  # model fleshkadan
```
Bu uzoq davom etadi (model 1,5 GB, ovoz modeli 117 MB). Skriptni fonda ishga tushir va tugashini kut. Foydalanuvchiga
«yuklanmoqda, ~N daqiqa» deb ayt. Skript 7 bosqichni «OK» bilan chiqaradi va oxirida `TAYYOR` deydi. Yiqilsa, xatoni o'qib
sababini top, tuzat va skriptni qayta ishga tushir (qayta ishga tushirish xavfsiz).

| Xato | Nima qilish |
|---|---|
| `npm ci` yiqildi | `node --version` 20+ ekanini va tarmoq/proksini tekshir |
| `ffmpeg.exe` topilmadi (3-bosqich) | yangi npm o'rnatish skriptlarini bloklagan: `vosita` ichida `node node_modules/ffmpeg-static/install.js`, keyin skriptni qayta ishga tushir |
| uv yoki Python yuklanmadi | github.com ochilishini tekshir (`Invoke-WebRequest https://github.com -UseBasicParsing`) |
| model yuklanmadi | internetni tekshir yoki `-ModelManba` bilan fleshkadan ber |
| ovoz (Gapiring) ishlamadi | huggingface.co ochilishini tekshir: ovoz modeli birinchi marta shu yerdan yuklanadi |
| render ishlamadi | Microsoft Edge o'rnatilganini tekshir |
| `RUXSAT YO'Q` | 3–4-qadamlar bajarilmagan, admin cheklagan yoki aicoder.uz ochilmayapti (internetni tekshir) |

## 6. Tekshiruv (o'zing ko'r)

Git Bash'da:
```bash
cd "<PAPKA>" && source vosita/muhit.sh && cd loyihalar/kidopath-target && node yangila.mjs && bash ../../vosita/korib.sh video-reels.html 3,20,40,58 varaq.jpg
```
`varaq.jpg` ni Read bilan ko'r: to'rt kadrda KidoPath videosi (matn, telefon ekranlari) bo'lishi kerak. Keyin ovozni sina:
```bash
node "<PAPKA>/real-video/vosita/ovoz.mjs" sinov.wav --matn "Assalomu alaykum. Ovoz tayyor." --ovoz nilufar --rol assistant --uslub warm
```
va `sinov.wav` ni `SendUserFile` bilan foydalanuvchiga yubor, tinglab ko'rsin.

## 7. Yakun — foydalanuvchiga ayt

1. Nima o'rnatildi, qayerga va nima tekshirildi (qisqa ro'yxat).
2. **Claude Code'ni `<PAPKA>` papkasida qayta och.** Shunda qoidalar (`CLAUDE.md`) va `reklama-video` skill'i ishlaydi.
   Boshqa loyihalarda ham ishlaydi: `~/.claude/CLAUDE.md` ga shu papkaga yo'llanma yozildi.
3. Buyruq namunalari (`YORIQNOMA.md` dan):
   - «Shu ssenariyda video yasa: …» (Claude ovoz tanlashni so'raydi)
   - «Shu matnni Nilufar ovozida o'qi: …»
   - «KidoPath uchun ota-onalarga maslahat formatida video ssenariy tayyorla, mavzu: …»
4. Ovozni tinglab tanlash uchun `OVOZ-STUDIYA.bat` bor.
5. Yangi versiya chiqqanda «video vositalarini yangila» desa kifoya (`node ochar.mjs yangila`).
