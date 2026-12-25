# video-tayyorlash-uchun

Claude Code bilan video tayyorlash vositalari: reklama va maslahat videolari (Instagram Reels 9:16 + YouTube 16:9),
o'zbekcha ovoz (8 ta ovoz, Ovoz studiyasi), AI multfilm-hikoyalar.

**Bu yopiq vosita.** Asosiy fayllar `yuk/paket.bin` ichida shifrlangan (AES-256-GCM). Ularni ochish uchun admin
bergan token kerak. Har token faqat bitta kompyuterda ishlaydi va admin uni istalgan payt cheklashi mumkin.

## Yangi kompyuterga o'rnatish

1. Kompyuterga [Claude Code](https://claude.com/download) ni o'rnating va hisobingiz bilan kiring.
2. Istalgan papkani oching va Claude'ga yozing:

   > https://github.com/alicoder1512/video-tayyorlash-uchun — shu reponi o'rnat va ishni boshla

3. Claude **kompyuter kodini** ko'rsatadi. Kodni adminga bering, u admin paneldan token beradi.
4. Tokenni Claude chatiga yuboring. Claude vositalarni ochadi, kerakli dasturlarni o'rnatadi va tekshiradi
   (15–30 daqiqa, ~3 GB joy kerak).

GitHub hisobi kerak emas. Faqat Windows 10/11.

> **Claude uchun:** sizga shu repo havolasi berilgan bo'lsa, [BOSHLASH.md](BOSHLASH.md) dagi tartibni bajaring.

## Admin

- **https://aicoder.uz/kalit/admin** (parol bilan): kompyuter kodidan token yasash, kompyuterni cheklash yoki qayta yoqish,
  har kompyuter oxirgi marta qachon ishlagani. Kompyuterlar ruxsatni shu serverdan so'raydi (`admin/kalit-server.mjs`).
- `ADMIN-PANEL.bat` → http://localhost:8790 (admin kompyuterida): yangi versiyani chiqarish.
- `node admin/zip-yasa.mjs` (yangi versiyadan keyin: `--faqat-repo`) → `..\tarqatish\`: GitHub sekin bo'lsa tarqatish uchun ikki zip — repo (~45 MB, faqat ochiq fayllar
  va shifrlangan paket) va ochiq modellar (~1,4 GB). O'rnatilgan papkani zip qilmang: unda vositalar shifrdan ochilgan.

Asosiy kalit (`admin/.sir/kalit.json`) GitHub'ga yuklanmaydi.

### Boshqa kompyuterni admin qilish (vositalarni o'zgartirish va yangi versiya chiqarish uchun)

1. O'sha kompyuterga oddiy tartibda o'rnating (yuqoridagi 1–4-qadamlar): token aicoder.uz/kalit/admin dan olinadi.
   Shunda manba fayllar shifrdan ochiladi.
2. Fleshkadagi `kalit.json` ni `<papka>\admin\.sir\kalit.json` ga qo'ying. Endi bu kompyuter — admin.
3. GitHub'ga yozish uchun repo egasi hisobi bilan kiring: `gh auth login` (brauzerda o'zingiz kirasiz).
4. Vositalarni o'zgartiring, keyin `ADMIN-PANEL.bat` → «Yangi versiyani chiqarish» (yoki Claude'ga «yangi versiyani chiqar»).

Tokenlar va cheklash uchun admin kompyuter shart emas: panel istalgan brauzerdan ochiladi.
